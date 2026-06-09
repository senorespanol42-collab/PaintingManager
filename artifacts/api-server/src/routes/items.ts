import { Router } from "express";
import { db, itemsTable, categoriesTable, publicationsTable, platformSettingsTable } from "@workspace/db";
import { eq, and, ilike, sql } from "drizzle-orm";
import multer from "multer";
import path from "path";
import fs from "fs";
import {
  CreateItemBody,
  UpdateItemBody,
  UpdateItemStatusBody,
  GetItemParams,
  UpdateItemParams,
  DeleteItemParams,
  UpdateItemStatusParams,
  ListItemsQueryParams,
} from "@workspace/api-zod";
import { PLATFORMS } from "./platforms";
import { publishToTelegram, updateDescriptionOnTelegram } from "../lib/publishers/telegram";
import { publishToVk, updateDescriptionOnVk } from "../lib/publishers/vk";
import { publishToInstagram } from "../lib/publishers/instagram";
import { publishToFacebook, updateDescriptionOnFacebook } from "../lib/publishers/facebook";
import { publishToAvito, updateDescriptionOnAvito } from "../lib/publishers/avito";
import { publishToArtmajeur, updateDescriptionOnArtmajeur } from "../lib/publishers/artmajeur";

const router = Router();

const workspaceRoot = process.cwd().endsWith(path.join("artifacts", "api-server"))
  ? path.resolve(process.cwd(), "../..")
  : process.cwd();

const uploadsDir = path.resolve(workspaceRoot, "artifacts/api-server/uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

function platformName(id: string): string {
  return PLATFORMS.find((p) => p.id === id)?.nameRu ?? id;
}

function getPublicBaseUrl(): string {
  const domains = process.env.REPLIT_DOMAINS;
  if (domains) {
    const primary = domains.split(",")[0]?.trim();
    if (primary) return `https://${primary}`;
  }
  return `http://localhost:${process.env.PORT ?? 8080}`;
}

function formatPublication(p: typeof publicationsTable.$inferSelect) {
  return {
    id: p.id,
    itemId: p.itemId,
    platform: p.platform,
    platformName: p.platformName,
    status: p.status,
    externalUrl: p.externalUrl ?? null,
    externalId: p.externalId ?? null,
    views: p.views,
    likes: p.likes,
    commentsCount: p.commentsCount,
    publishedAt: p.publishedAt.toISOString(),
    lastSyncedAt: p.lastSyncedAt?.toISOString() ?? null,
  };
}

async function syncDescriptionToPlatforms(
  itemId: number,
  item: { name: string; price: number; description?: string },
  settingsMap: Map<string, Record<string, string>>
): Promise<Array<{ platform: string; platformName: string; success: boolean; error?: string | null }>> {
  const pubs = await db.select().from(publicationsTable)
    .where(and(eq(publicationsTable.itemId, itemId), eq(publicationsTable.status, "published")));

  const syncResults: Array<{ platform: string; platformName: string; success: boolean; error?: string | null }> = [];

  for (const pub of pubs) {
    if (!pub.externalId) continue;
    const creds = settingsMap.get(pub.platform) ?? {};
    let result: { success: boolean; error?: string };

    try {
      switch (pub.platform) {
        case "telegram":
          result = await updateDescriptionOnTelegram(
            { botToken: creds.botToken ?? "", chatId: creds.chatId ?? "" },
            pub.externalId, item
          );
          break;
        case "vk":
          result = await updateDescriptionOnVk(
            { accessToken: creds.accessToken ?? "", ownerId: creds.ownerId ?? "" },
            pub.externalId, item
          );
          break;
        case "facebook":
          result = await updateDescriptionOnFacebook(
            { pageAccessToken: creds.pageAccessToken ?? "", pageId: creds.pageId ?? "" },
            pub.externalId, item
          );
          break;
        case "avito":
          result = await updateDescriptionOnAvito(
            { clientId: creds.clientId ?? "", clientSecret: creds.clientSecret ?? "" },
            pub.externalId, item
          );
          break;
        case "artmajeur":
          result = await updateDescriptionOnArtmajeur(
            { apiKey: creds.apiKey ?? "", pseudonym: creds.pseudonym ?? "" },
            pub.externalId, item
          );
          break;
        default:
          continue;
      }
    } catch (err) {
      result = { success: false, error: (err as Error).message };
    }

    if (result.success) {
      await db.update(publicationsTable)
        .set({ lastSyncedAt: new Date() })
        .where(eq(publicationsTable.id, pub.id));
    }

    syncResults.push({
      platform: pub.platform,
      platformName: pub.platformName,
      success: result.success,
      error: result.error ?? null,
    });
  }

  return syncResults;
}

async function formatItem(item: typeof itemsTable.$inferSelect) {
  const cat = await db.select().from(categoriesTable).where(eq(categoriesTable.id, item.categoryId)).then((r) => r[0]);
  const pubs = await db.select().from(publicationsTable).where(eq(publicationsTable.itemId, item.id));
  const publishedPlatforms = pubs.filter((p) => p.status === "published").map((p) => p.platform);
  return {
    id: item.id,
    categoryId: item.categoryId,
    categoryName: cat?.name ?? "",
    name: item.name,
    price: parseFloat(item.price),
    description: item.description ?? null,
    gallery: item.gallery ?? null,
    imageUrl: item.imageUrl ?? null,
    status: item.status,
    publishedPlatforms,
    totalViews: item.totalViews,
    totalLikes: item.totalLikes,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

router.get("/items", async (req, res) => {
  const params = ListItemsQueryParams.parse({
    categoryId: req.query.categoryId ? Number(req.query.categoryId) : undefined,
    status: req.query.status,
    search: req.query.search,
  });

  let query = db.select().from(itemsTable).$dynamic();
  const conditions = [];
  if (params.categoryId !== undefined) conditions.push(eq(itemsTable.categoryId, params.categoryId));
  if (params.status) conditions.push(eq(itemsTable.status, params.status));
  if (params.search) conditions.push(ilike(itemsTable.name, `%${params.search}%`));
  if (conditions.length > 0) query = query.where(and(...conditions));

  const items = await query.orderBy(sql`${itemsTable.updatedAt} DESC`);
  const formatted = await Promise.all(items.map(formatItem));
  res.json(formatted);
});

router.get("/items/:id", async (req, res) => {
  const { id } = GetItemParams.parse({ id: Number(req.params.id) });
  const [item] = await db.select().from(itemsTable).where(eq(itemsTable.id, id));
  if (!item) { res.status(404).json({ error: "Item not found" }); return; }
  res.json(await formatItem(item));
});

router.post("/items", async (req, res) => {
  const body = CreateItemBody.parse(req.body);
  const [item] = await db.insert(itemsTable).values({
    categoryId: body.categoryId,
    name: body.name,
    price: String(body.price),
    description: body.description,
    gallery: body.gallery,
    status: body.status,
  }).returning();
  res.status(201).json(await formatItem(item!));
});

router.patch("/items/:id", async (req, res) => {
  const { id } = UpdateItemParams.parse({ id: Number(req.params.id) });
  const body = UpdateItemBody.parse(req.body);
  const descriptionChanged = body.description !== undefined;

  const [item] = await db.update(itemsTable).set({
    ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
    ...(body.name !== undefined ? { name: body.name } : {}),
    ...(body.price !== undefined ? { price: String(body.price) } : {}),
    ...(body.description !== undefined ? { description: body.description } : {}),
    ...(body.gallery !== undefined ? { gallery: body.gallery } : {}),
    ...(body.status !== undefined ? { status: body.status } : {}),
  }).where(eq(itemsTable.id, id)).returning();
  if (!item) { res.status(404).json({ error: "Item not found" }); return; }

  if (descriptionChanged) {
    const allSettings = await db.select().from(platformSettingsTable);
    const settingsMap = new Map(allSettings.map((s) => [s.platform, JSON.parse(s.credentials) as Record<string, string>]));
    await syncDescriptionToPlatforms(id, {
      name: item.name,
      price: parseFloat(item.price),
      description: item.description ?? undefined,
    }, settingsMap);
  }

  res.json(await formatItem(item));
});

router.delete("/items/:id", async (req, res) => {
  const { id } = DeleteItemParams.parse({ id: Number(req.params.id) });
  await db.delete(publicationsTable).where(eq(publicationsTable.itemId, id));
  await db.delete(itemsTable).where(eq(itemsTable.id, id));
  res.status(204).send();
});

router.patch("/items/:id/status", async (req, res) => {
  const { id } = UpdateItemStatusParams.parse({ id: Number(req.params.id) });
  const body = UpdateItemStatusBody.parse(req.body);
  const [item] = await db.update(itemsTable).set({ status: body.status }).where(eq(itemsTable.id, id)).returning();
  if (!item) { res.status(404).json({ error: "Item not found" }); return; }
  res.json(await formatItem(item));
});

router.post("/items/:id/image", upload.single("image"), async (req, res) => {
  const id = Number(req.params.id);
  if (!req.file) { res.status(400).json({ error: "No image uploaded" }); return; }

  const imageUrl = `/api/uploads/${req.file.filename}`;
  const [item] = await db.update(itemsTable).set({ imageUrl }).where(eq(itemsTable.id, id)).returning();
  if (!item) { res.status(404).json({ error: "Item not found" }); return; }
  res.json(await formatItem(item));
});

router.post("/items/:id/publications", async (req, res) => {
  const id = Number(req.params.id);
  const { platforms } = req.body as { platforms: string[] };

  const [item] = await db.select().from(itemsTable).where(eq(itemsTable.id, id));
  if (!item) { res.status(404).json({ error: "Item not found" }); return; }

  const existing = await db.select().from(publicationsTable).where(eq(publicationsTable.itemId, id));
  const existingPlatforms = new Set(existing.map((p) => p.platform));

  const newPlatforms = platforms.filter((p) => !existingPlatforms.has(p));

  const allSettings = await db.select().from(platformSettingsTable);
  const settingsMap = new Map(allSettings.map((s) => [s.platform, JSON.parse(s.credentials) as Record<string, string>]));

  const publicBaseUrl = getPublicBaseUrl();
  const itemData = {
    name: item.name,
    price: parseFloat(item.price),
    description: item.description ?? undefined,
    imageUrl: item.imageUrl ?? undefined,
    publicBaseUrl,
  };

  const results: Array<{ platform: string; status: "published" | "failed"; externalUrl?: string; externalId?: string; error?: string }> = [];

  for (const platform of newPlatforms) {
    const creds = settingsMap.get(platform) ?? {};
    let result: { success: boolean; externalUrl?: string; externalId?: string; error?: string };

    try {
      switch (platform) {
        case "telegram":
          result = await publishToTelegram(
            { botToken: creds.botToken ?? "", chatId: creds.chatId ?? "" },
            itemData
          );
          break;
        case "vk":
          result = await publishToVk(
            { accessToken: creds.accessToken ?? "", ownerId: creds.ownerId ?? "" },
            itemData
          );
          break;
        case "instagram":
          result = await publishToInstagram(
            { accessToken: creds.accessToken ?? "", accountId: creds.accountId ?? "" },
            itemData
          );
          break;
        case "facebook":
          result = await publishToFacebook(
            { pageAccessToken: creds.pageAccessToken ?? "", pageId: creds.pageId ?? "" },
            itemData
          );
          break;
        case "avito":
          result = await publishToAvito(
            { clientId: creds.clientId ?? "", clientSecret: creds.clientSecret ?? "" },
            itemData
          );
          break;
        case "artmajeur":
          result = await publishToArtmajeur(
            { apiKey: creds.apiKey ?? "", pseudonym: creds.pseudonym ?? "" },
            itemData
          );
          break;
        default:
          result = { success: false, error: "Неизвестная платформа" };
      }
    } catch (err) {
      result = { success: false, error: (err as Error).message };
    }

    results.push({
      platform,
      status: result.success ? "published" : "failed",
      externalUrl: result.externalUrl,
      externalId: result.externalId,
      error: result.error,
    });
  }

  if (results.length > 0) {
    await db.insert(publicationsTable).values(
      results.map((r) => ({
        itemId: id,
        platform: r.platform,
        platformName: platformName(r.platform),
        status: r.status,
        externalUrl: r.externalUrl ?? null,
        externalId: r.externalId ?? null,
      }))
    );
  }

  const allPubs = await db.select().from(publicationsTable).where(eq(publicationsTable.itemId, id));
  const response = allPubs.map(formatPublication);
  res.status(201).json(response);
});

router.get("/items/:id/publications", async (req, res) => {
  const id = Number(req.params.id);
  const pubs = await db.select().from(publicationsTable).where(eq(publicationsTable.itemId, id));
  res.json(pubs.map(formatPublication));
});

router.post("/items/:id/sync", async (req, res) => {
  const id = Number(req.params.id);
  const [item] = await db.select().from(itemsTable).where(eq(itemsTable.id, id));
  if (!item) { res.status(404).json({ error: "Item not found" }); return; }

  const allSettings = await db.select().from(platformSettingsTable);
  const settingsMap = new Map(allSettings.map((s) => [s.platform, JSON.parse(s.credentials) as Record<string, string>]));

  const results = await syncDescriptionToPlatforms(id, {
    name: item.name,
    price: parseFloat(item.price),
    description: item.description ?? undefined,
  }, settingsMap);

  res.json(results);
});

export default router;

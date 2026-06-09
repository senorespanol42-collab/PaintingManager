import { Router } from "express";
import { db, itemsTable, categoriesTable, publicationsTable } from "@workspace/db";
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

router.post("/items", async (req, res) => {
  const body = CreateItemBody.parse(req.body);
  const [item] = await db
    .insert(itemsTable)
    .values({
      categoryId: body.categoryId,
      name: body.name,
      price: String(body.price),
      gallery: body.gallery,
      status: body.status,
    })
    .returning();
  res.status(201).json(await formatItem(item));
});

router.get("/items/:id", async (req, res) => {
  const { id } = GetItemParams.parse({ id: Number(req.params.id) });
  const [item] = await db.select().from(itemsTable).where(eq(itemsTable.id, id));
  if (!item) { res.status(404).json({ error: "Item not found" }); return; }
  res.json(await formatItem(item));
});

router.patch("/items/:id", async (req, res) => {
  const { id } = UpdateItemParams.parse({ id: Number(req.params.id) });
  const body = UpdateItemBody.parse(req.body);
  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.price !== undefined) updates.price = String(body.price);
  if (body.gallery !== undefined) updates.gallery = body.gallery;
  if (body.categoryId !== undefined) updates.categoryId = body.categoryId;
  if (body.status !== undefined) updates.status = body.status;

  const [item] = await db.update(itemsTable).set(updates).where(eq(itemsTable.id, id)).returning();
  if (!item) { res.status(404).json({ error: "Item not found" }); return; }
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
  const [item] = await db
    .update(itemsTable)
    .set({ status: body.status })
    .where(eq(itemsTable.id, id))
    .returning();
  if (!item) { res.status(404).json({ error: "Item not found" }); return; }
  res.json(await formatItem(item));
});

router.post("/items/:id/image", upload.single("image"), async (req, res) => {
  const id = Number(req.params.id);
  if (!req.file) { res.status(400).json({ error: "No file uploaded" }); return; }

  const imageUrl = `/api/uploads/${req.file.filename}`;
  const [item] = await db.update(itemsTable).set({ imageUrl }).where(eq(itemsTable.id, id)).returning();
  if (!item) { res.status(404).json({ error: "Item not found" }); return; }
  res.json(await formatItem(item));
});

router.post("/items/:id/publications", async (req, res) => {
  const id = Number(req.params.id);
  const { platforms } = req.body as { platforms: string[] };

  const existing = await db.select().from(publicationsTable).where(eq(publicationsTable.itemId, id));
  const existingPlatforms = new Set(existing.map((p) => p.platform));

  const newPubs = platforms.filter((p: string) => !existingPlatforms.has(p));
  if (newPubs.length > 0) {
    await db.insert(publicationsTable).values(
      newPubs.map((p: string) => ({
        itemId: id,
        platform: p,
        platformName: platformName(p),
        status: "published",
      }))
    );
  }

  const allPubs = await db.select().from(publicationsTable).where(eq(publicationsTable.itemId, id));
  const result = allPubs.map((p) => ({
    id: p.id,
    itemId: p.itemId,
    platform: p.platform,
    platformName: p.platformName,
    status: p.status,
    externalUrl: p.externalUrl ?? null,
    views: p.views,
    likes: p.likes,
    commentsCount: p.commentsCount,
    publishedAt: p.publishedAt.toISOString(),
    lastSyncedAt: p.lastSyncedAt?.toISOString() ?? null,
  }));
  res.status(201).json(result);
});

router.get("/items/:id/publications", async (req, res) => {
  const id = Number(req.params.id);
  const pubs = await db.select().from(publicationsTable).where(eq(publicationsTable.itemId, id));
  res.json(
    pubs.map((p) => ({
      id: p.id,
      itemId: p.itemId,
      platform: p.platform,
      platformName: p.platformName,
      status: p.status,
      externalUrl: p.externalUrl ?? null,
      views: p.views,
      likes: p.likes,
      commentsCount: p.commentsCount,
      publishedAt: p.publishedAt.toISOString(),
      lastSyncedAt: p.lastSyncedAt?.toISOString() ?? null,
    }))
  );
});

export default router;

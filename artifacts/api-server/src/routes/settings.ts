import { Router } from "express";
import { db, platformSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { PLATFORMS } from "./platforms";
import { testTelegram } from "../lib/publishers/telegram";
import { testVk } from "../lib/publishers/vk";
import { testInstagram } from "../lib/publishers/instagram";
import { testFacebook } from "../lib/publishers/facebook";
import { testAvito } from "../lib/publishers/avito";
import { testArtmajeur } from "../lib/publishers/artmajeur";

const router = Router();

function formatSettings(row: typeof platformSettingsTable.$inferSelect) {
  let credentials: Record<string, unknown> = {};
  try { credentials = JSON.parse(row.credentials); } catch {}
  return {
    platformId: row.platform,
    isConfigured: Object.values(credentials).some((v) => v !== "" && v !== null && v !== undefined),
    credentials,
    updatedAt: row.updatedAt.toISOString(),
  };
}

router.get("/settings/platforms", async (_req, res) => {
  const rows = await db.select().from(platformSettingsTable);
  const byId = new Map(rows.map((r) => [r.platform, r]));

  const result = PLATFORMS.map((p) => {
    const row = byId.get(p.id);
    if (row) return formatSettings(row);
    return { platformId: p.id, isConfigured: false, credentials: {}, updatedAt: null };
  });

  res.json(result);
});

router.get("/settings/platforms/:id", async (req, res) => {
  const platform = req.params.id;
  const [row] = await db.select().from(platformSettingsTable).where(eq(platformSettingsTable.platform, platform));
  if (!row) {
    res.json({ platformId: platform, isConfigured: false, credentials: {}, updatedAt: null });
    return;
  }
  res.json(formatSettings(row));
});

router.put("/settings/platforms/:id", async (req, res) => {
  const platform = req.params.id;
  const credentials = req.body.credentials as Record<string, unknown>;

  const [existing] = await db.select().from(platformSettingsTable).where(eq(platformSettingsTable.platform, platform));

  if (existing) {
    const [row] = await db
      .update(platformSettingsTable)
      .set({ credentials: JSON.stringify(credentials) })
      .where(eq(platformSettingsTable.platform, platform))
      .returning();
    res.json(formatSettings(row!));
  } else {
    const [row] = await db
      .insert(platformSettingsTable)
      .values({ platform, credentials: JSON.stringify(credentials) })
      .returning();
    res.json(formatSettings(row!));
  }
});

router.delete("/settings/platforms/:id", async (req, res) => {
  const platform = req.params.id;
  await db.delete(platformSettingsTable).where(eq(platformSettingsTable.platform, platform));
  res.status(204).send();
});

router.post("/settings/platforms/:id/test", async (req, res) => {
  const platform = req.params.id;
  const [row] = await db.select().from(platformSettingsTable).where(eq(platformSettingsTable.platform, platform));

  if (!row) {
    res.json({ success: false, message: "Credentials not configured" });
    return;
  }

  let credentials: Record<string, string> = {};
  try { credentials = JSON.parse(row.credentials); } catch {}

  try {
    let result: { success: boolean; message: string };

    switch (platform) {
      case "telegram":
        result = await testTelegram({ botToken: credentials.botToken, chatId: credentials.chatId });
        break;
      case "vk":
        result = await testVk({ accessToken: credentials.accessToken, ownerId: credentials.ownerId });
        break;
      case "instagram":
        result = await testInstagram({ accessToken: credentials.accessToken, accountId: credentials.accountId });
        break;
      case "facebook":
        result = await testFacebook({ pageAccessToken: credentials.pageAccessToken, pageId: credentials.pageId });
        break;
      case "avito":
        result = await testAvito({ clientId: credentials.clientId, clientSecret: credentials.clientSecret });
        break;
      case "artmajeur":
        result = await testArtmajeur({ apiKey: credentials.apiKey, pseudonym: credentials.pseudonym });
        break;
      default:
        result = { success: false, message: "Неизвестная платформа" };
    }

    res.json(result);
  } catch (err) {
    res.json({ success: false, message: `Ошибка соединения: ${(err as Error).message}` });
  }
});

export default router;

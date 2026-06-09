import { Router } from "express";
import { db, categoriesTable, itemsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import {
  CreateCategoryBody,
  UpdateCategoryBody,
  GetCategoryParams,
  UpdateCategoryParams,
  DeleteCategoryParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/categories", async (req, res) => {
  const cats = await db.select().from(categoriesTable).orderBy(categoriesTable.name);
  const counts = await db
    .select({ categoryId: itemsTable.categoryId, count: sql<number>`count(*)::int` })
    .from(itemsTable)
    .groupBy(itemsTable.categoryId);
  const countMap = new Map(counts.map((c) => [c.categoryId, c.count]));

  const result = cats.map((c) => ({
    id: c.id,
    name: c.name,
    enabledPlatforms: JSON.parse(c.enabledPlatforms) as string[],
    itemCount: countMap.get(c.id) ?? 0,
    createdAt: c.createdAt.toISOString(),
  }));
  res.json(result);
});

router.post("/categories", async (req, res) => {
  const body = CreateCategoryBody.parse(req.body);
  const [cat] = await db
    .insert(categoriesTable)
    .values({ name: body.name, enabledPlatforms: JSON.stringify(body.enabledPlatforms) })
    .returning();
  res.status(201).json({
    id: cat.id,
    name: cat.name,
    enabledPlatforms: JSON.parse(cat.enabledPlatforms) as string[],
    itemCount: 0,
    createdAt: cat.createdAt.toISOString(),
  });
});

router.get("/categories/:id", async (req, res) => {
  const { id } = GetCategoryParams.parse({ id: Number(req.params.id) });
  const [cat] = await db.select().from(categoriesTable).where(eq(categoriesTable.id, id));
  if (!cat) { res.status(404).json({ error: "Category not found" }); return; }

  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(itemsTable)
    .where(eq(itemsTable.categoryId, id));

  res.json({
    id: cat.id,
    name: cat.name,
    enabledPlatforms: JSON.parse(cat.enabledPlatforms) as string[],
    itemCount: row?.count ?? 0,
    createdAt: cat.createdAt.toISOString(),
  });
});

router.patch("/categories/:id", async (req, res) => {
  const { id } = UpdateCategoryParams.parse({ id: Number(req.params.id) });
  const body = UpdateCategoryBody.parse(req.body);
  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.enabledPlatforms !== undefined) updates.enabledPlatforms = JSON.stringify(body.enabledPlatforms);

  const [cat] = await db.update(categoriesTable).set(updates).where(eq(categoriesTable.id, id)).returning();
  if (!cat) { res.status(404).json({ error: "Category not found" }); return; }

  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(itemsTable)
    .where(eq(itemsTable.categoryId, id));

  res.json({
    id: cat.id,
    name: cat.name,
    enabledPlatforms: JSON.parse(cat.enabledPlatforms) as string[],
    itemCount: row?.count ?? 0,
    createdAt: cat.createdAt.toISOString(),
  });
});

router.delete("/categories/:id", async (req, res) => {
  const { id } = DeleteCategoryParams.parse({ id: Number(req.params.id) });
  await db.delete(categoriesTable).where(eq(categoriesTable.id, id));
  res.status(204).send();
});

export default router;

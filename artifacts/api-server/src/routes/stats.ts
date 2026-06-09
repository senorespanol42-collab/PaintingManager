import { Router } from "express";
import { db, itemsTable, categoriesTable, publicationsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const router = Router();

router.get("/stats/summary", async (_req, res) => {
  const [totals] = await db
    .select({
      totalItems: sql<number>`count(*)::int`,
      itemsForSale: sql<number>`count(*) filter (where status = 'for_sale')::int`,
      itemsSold: sql<number>`count(*) filter (where status = 'sold')::int`,
      itemsFinished: sql<number>`count(*) filter (where status = 'finished')::int`,
      totalRevenue: sql<number>`coalesce(sum(price) filter (where status in ('sold', 'finished')), 0)::float`,
      totalViews: sql<number>`coalesce(sum(total_views), 0)::int`,
    })
    .from(itemsTable);

  const [{ count: totalPublications }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(publicationsTable);

  const [{ count: totalCategories }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(categoriesTable);

  res.json({
    totalItems: totals?.totalItems ?? 0,
    itemsForSale: totals?.itemsForSale ?? 0,
    itemsSold: totals?.itemsSold ?? 0,
    itemsFinished: totals?.itemsFinished ?? 0,
    totalRevenue: totals?.totalRevenue ?? 0,
    totalViews: totals?.totalViews ?? 0,
    totalPublications: totalPublications ?? 0,
    totalCategories: totalCategories ?? 0,
  });
});

router.get("/stats/by-category", async (_req, res) => {
  const cats = await db.select().from(categoriesTable).orderBy(categoriesTable.name);
  const result = await Promise.all(
    cats.map(async (cat) => {
      const [row] = await db
        .select({
          itemCount: sql<number>`count(*)::int`,
          soldCount: sql<number>`count(*) filter (where status in ('sold','finished'))::int`,
        })
        .from(itemsTable)
        .where(eq(itemsTable.categoryId, cat.id));
      return {
        categoryId: cat.id,
        categoryName: cat.name,
        itemCount: row?.itemCount ?? 0,
        soldCount: row?.soldCount ?? 0,
      };
    })
  );
  res.json(result);
});

router.get("/stats/by-status", async (_req, res) => {
  const rows = await db
    .select({
      status: itemsTable.status,
      count: sql<number>`count(*)::int`,
      totalValue: sql<number>`coalesce(sum(price), 0)::float`,
    })
    .from(itemsTable)
    .groupBy(itemsTable.status);

  res.json(
    rows.map((r) => ({
      status: r.status,
      count: r.count,
      totalValue: r.totalValue,
    }))
  );
});

export default router;

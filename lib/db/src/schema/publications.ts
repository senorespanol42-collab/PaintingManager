import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const publicationsTable = pgTable("publications", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id").notNull(),
  platform: text("platform").notNull(),
  platformName: text("platform_name").notNull(),
  status: text("status").notNull().default("published"),
  externalUrl: text("external_url"),
  externalId: text("external_id"),
  views: integer("views").notNull().default(0),
  likes: integer("likes").notNull().default(0),
  commentsCount: integer("comments_count").notNull().default(0),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
});

export const insertPublicationSchema = createInsertSchema(publicationsTable).omit({ id: true, publishedAt: true });
export type InsertPublication = z.infer<typeof insertPublicationSchema>;
export type Publication = typeof publicationsTable.$inferSelect;

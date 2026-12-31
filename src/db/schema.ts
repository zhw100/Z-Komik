import { index, integer, jsonb, pgTable, primaryKey, real, text, timestamp } from "drizzle-orm/pg-core";

/** Cache hasil dari sumber supaya halaman tetap cepat dan tetap hidup saat sumber lambat. */
export const sourceCache = pgTable("source_cache", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const bookmarks = pgTable(
  "bookmarks",
  {
    deviceId: text("device_id").notNull(),
    source: text("source").notNull(),
    seriesId: text("series_id").notNull(),
    title: text("title").notNull(),
    cover: text("cover"),
    coverProxy: text("cover_proxy"),
    type: text("type"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.deviceId, t.source, t.seriesId] })],
);

export const readingHistory = pgTable(
  "reading_history",
  {
    deviceId: text("device_id").notNull(),
    source: text("source").notNull(),
    seriesId: text("series_id").notNull(),
    title: text("title").notNull(),
    cover: text("cover"),
    coverProxy: text("cover_proxy"),
    type: text("type"),
    chapterId: text("chapter_id").notNull(),
    chapterNumber: real("chapter_number"),
    page: integer("page").notNull().default(1),
    totalPages: integer("total_pages").notNull().default(1),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.deviceId, t.source, t.seriesId] }),
    index("history_device_time").on(t.deviceId, t.updatedAt),
  ],
);

import {
  date,
  pgTable,
  text,
  timestamp,
  serial,
  time,
  vector,
  index,
} from "drizzle-orm/pg-core";

import { EVENT_CATEGORIES } from "../agent/types.js";

export const runsTable = pgTable("runs", {
  runId: text("run_id").primaryKey(),
  dateFrom: date("date_from", { mode: "string" }).notNull(),
  dateTo: date("date_to", { mode: "string" }).notNull(),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "string",
  }).notNull(),
});

export const eventsTable = pgTable(
  "events",
  {
    id: serial("id").primaryKey(),
    dedupKey: text("dedup_key").notNull().unique(), // normalized link + start date

    // ── Every field from EventSchema ──
    title: text("title").notNull(),
    description: text("description").notNull(), // in the source language
    sourceLanguage: text("source_language").notNull(), // 'de', 'en', …
    summaryEn: text("summary_en").notNull(),
    source: text("source").notNull(), // where the facts came from
    link: text("link").notNull(), // the event's own page
    category: text("category", { enum: EVENT_CATEGORIES }).array().notNull(),
    venue: text("venue"),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
    startTime: time("start_time"), // Berlin local time
    endTime: time("end_time"), // earlier than start_time = ends next day

    // ── Bookkeeping ──
    lastRunId: text("last_run_id").references(() => runsTable.runId),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),

    // ── For natural-language search later (nullable until filled) ──
    embedding: vector("embedding", { dimensions: 1536 }),
  },
  (t) => [index("events_start_date_idx").on(t.startDate)],
);

import { sql } from "drizzle-orm";

import type { RunRecord } from "../agent/runs.js";
import { generateDedupKey } from "./dedup.js";
import { db } from "./index.js";
import { eventsTable, runsTable } from "./schema.js";

type EventRow = typeof eventsTable.$inferInsert;

function excluded(column: { name: string }) {
  return sql.raw(`excluded."${column.name}"`);
}

export async function saveRunToDb(run: RunRecord): Promise<void> {
  await db.insert(runsTable).values({
    runId: run.runName,
    dateFrom: run.from,
    dateTo: run.to,
    createdAt: run.createdAt,
  });

  if (run.events.length === 0) return;

  const rows: EventRow[] = run.events.map((e) => ({
    dedupKey: generateDedupKey(e),
    title: e.title,
    description: e.description,
    sourceLanguage: e.sourceLanguage,
    summaryEn: e.summaryEn,
    source: e.source,
    link: e.link,
    category: e.category,
    venue: e.venue,
    startDate: e.startDate,
    endDate: e.endDate,
    startTime: e.startTime,
    endTime: e.endTime,
    lastRunId: run.runName,
  }));

  // Postgres can't update the same row twice in one statement, so two events
  // in this run with the same key must become one. Map.set overwrites:
  // the last one wins.
  const uniqueRows = new Map<string, EventRow>();
  for (const row of rows) uniqueRows.set(row.dedupKey, row);

  await db
    .insert(eventsTable)
    .values([...uniqueRows.values()])
    .onConflictDoUpdate({
      target: eventsTable.dedupKey,
      set: {
        title: excluded(eventsTable.title),
        description: excluded(eventsTable.description),
        sourceLanguage: excluded(eventsTable.sourceLanguage),
        summaryEn: excluded(eventsTable.summaryEn),
        source: excluded(eventsTable.source),
        link: excluded(eventsTable.link),
        category: excluded(eventsTable.category),
        venue: excluded(eventsTable.venue),
        startDate: excluded(eventsTable.startDate),
        endDate: excluded(eventsTable.endDate),
        startTime: excluded(eventsTable.startTime),
        endTime: excluded(eventsTable.endTime),
        lastRunId: run.runName,
        updatedAt: sql`now()`,
      },
    });
}

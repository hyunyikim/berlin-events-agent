import { startActiveObservation } from "@langfuse/tracing";
import * as z from "zod";

import { SERP_RESULT_LIMIT, VERIFY_BATCH_SIZE } from "./constants.js";
import { errorMessage, log, timer } from "../lib/logger.js";
import { langfuseHandler, model } from "../lib/model.js";
import { buildVerifyPrompt } from "./prompt.js";
import { Event, EventList, EventSchema } from "@berlin/shared";
import { serpWebSearch } from "../search/serp.js";

type DateWindow = { from: string; to: string };

// The only fields the verify step may change. Everything else (title,
// description, category, ...) is copied from the original event, so the
// model can't accidentally rewrite it.
const VERIFIED_FIELDS = [
  "link",
  "startDate",
  "endDate",
  "startTime",
  "endTime",
  "venue",
] as const;

// Reuse the field definitions (and their descriptions) from EventSchema,
// so the rules for each field live in one place.
const VerifiedFieldsSchema = z
  .object({
    link: EventSchema.shape.link,
    startDate: EventSchema.shape.startDate,
    endDate: EventSchema.shape.endDate,
    startTime: EventSchema.shape.startTime,
    endTime: EventSchema.shape.endTime,
    venue: EventSchema.shape.venue,
  })
  .meta({
    title: "verified_event_fields",
    description: "The checked and corrected fields of the event.",
  });

// Same model as the events agent, but it must answer in this shape.
const verifyModel = model.withStructuredOutput(VerifiedFieldsSchema);

function buildSearchQuery(event: Event): string {
  return [event.title, event.venue, "Berlin"].filter(Boolean).join(" ");
}

// Wraps serpSearch in a Langfuse span. serpSearch is not a LangChain call,
// so without this the search would be invisible in the trace.
function tracedSearch(query: string): Promise<string> {
  return startActiveObservation(
    "serp-search",
    async (span) => {
      span.update({ input: { query } });
      const results = await serpWebSearch({
        query,
        limit: SERP_RESULT_LIMIT,
      });
      span.update({ output: results });
      return results;
    },
    { asType: "tool" },
  );
}

// Checks ONE event: one search, then one LLM call.
// Never throws: if anything goes wrong, it returns the original event.
export function verifyEvent(event: Event, window: DateWindow): Promise<Event> {
  return startActiveObservation("verify-event", async (span) => {
    span.update({ input: event });
    const elapsed = timer();

    try {
      const searchResults = await tracedSearch(buildSearchQuery(event));

      const checked = await verifyModel.invoke(
        [
          { role: "system", content: buildVerifyPrompt(window) },
          {
            role: "user",
            content: `Event:\n${JSON.stringify(event, null, 2)}\n\nSearch results:\n${searchResults}`,
          },
        ],
        { callbacks: [langfuseHandler], runName: "verify-event-llm" },
      );

      // Merge, then validate the whole event again (e.g. endDate must not
      // be before startDate). If it's invalid, keep the original.
      const parsed = EventSchema.safeParse({ ...event, ...checked });
      if (!parsed.success) {
        throw new Error(`Invalid verified event: ${parsed.error.message}`);
      }
      const verified = parsed.data;

      const changed = VERIFIED_FIELDS.filter(
        (field) => event[field] !== verified[field],
      );
      log("verify_done", {
        title: event.title,
        changed: changed.join(",") || "none",
        tookMs: elapsed(),
      });
      span.update({ output: verified, metadata: { changed } });
      return verified;
    } catch (e) {
      log("verify_error", {
        title: event.title,
        error: errorMessage(e),
        tookMs: elapsed(),
      });
      span.update({
        output: event,
        level: "WARNING",
        statusMessage: errorMessage(e),
      });
      return event;
    }
  });
}

// Checks every event, VERIFY_BATCH_SIZE at a time, and keeps the order.
export function verifyEvents(
  events: EventList,
  window: DateWindow,
): Promise<EventList> {
  return startActiveObservation("verify-events", async (span) => {
    span.update({ input: { count: events.length } });
    const elapsed = timer();
    log("verify_start", {
      events: events.length,
      batchSize: VERIFY_BATCH_SIZE,
    });

    const verified: EventList = [];
    for (let i = 0; i < events.length; i += VERIFY_BATCH_SIZE) {
      const batch = events.slice(i, i + VERIFY_BATCH_SIZE);
      const results = await Promise.all(
        batch.map((event) => verifyEvent(event, window)),
      );
      verified.push(...results);
    }

    log("verify_all_done", { events: verified.length, tookMs: elapsed() });
    span.update({ output: { count: verified.length } });
    return verified;
  });
}

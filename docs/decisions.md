## 2026-11-18: Build the agent without an LLM framework

**Context:** I want an agent that finds Berlin events for a date range and returns them as a structured list.

**Decision:** Plain TypeScript, two tools:

- `web_search` — Tavily search, broad queries first, then narrower ones.
- `event_format` — validates the final event list; always the last call.

**Why:** I wanted to learn how an agent works under the hood, so I skipped frameworks like LangChain.

## 2026-11-20: Move the agent to LangChain

**Context:** The plain TypeScript agent works, but I want to build a more
complex agent. In the plain version I wrote everything by hand: the loop,
the turn limit, tool dispatch, output validation, error handling and logging.
Adding more features would make `agent.ts` harder to manage.

**Decision:** Rewrite the agent with LangChain (`createAgent`).

**Why:**

- LangChain already has the pieces I built by hand, so I can focus on the agent's behavior instead of the loop.
- I want to learn a framework that is used in real projects.

## 2026-11-22: Add Langfuse for tracing

**Context:** To check the agent's steps and results, I had to read through `.jsonl` log files by hand. This made it hard to review a run and see what to improve.

**Decision:** Add Langfuse for tracing. Traffic is low for now, so I use Langfuse Cloud on the free plan.

**Why:**

- Langfuse is open source, so if traffic grows, I can self-host it on my own server.

## 2026-11-25: Add a verify step and improve the prompt

**Context:** I checked several runs by hand in a
[Google Sheet](https://docs.google.com/spreadsheets/d/1yF1AGV2JnN2EXDrcthBz-uV0kgPvFCxmwHihrKMe2y8/edit?usp=sharing).
Almost every event had errors:

- `link` pointed to an aggregator page. The collector's searches are broad, so
  Tavily mostly returns listing pages without event-specific links.
- `startDate` was set to the first day of the search window, even when the
  event had started earlier.

**Decision:**

- Add a **verify step** after the collector. It searches for each event's
  official website with SerpAPI (Google results) and corrects wrong fields.
- Clarify the prompt and the event type's field descriptions (e.g. `startDate`
  is the real start date, even if it's before the search window).

**Why:** A search for one specific event finds its official page much more
often than a broad search, and Google results work better than Tavily's for
this. Some errors came from unclear instructions, so the prompt fix was enough.

**Result:** Correct events went from almost none to about 80%. It's a rough
manual check, but it was a quick way to catch the first obvious bugs.

## 2026-12-01: Add rule-based evaluation

**Decision:** Add a rule-based eval (`pnpm run eval`) with two metrics:

- `date_in_range` — the event overlaps the search window.
- `link_works` — the event's link responds.

**Why:** The events come from web search, so they change on every run and
there's no fixed answer to compare against. Rules check what every valid event
must have, whatever the search returns.

## 2026-12-05: Restructure backend into pnpm workspace

**Context:** I plan to add a NestJS API that serves events from Postgres. Everything was in one `backend/` folder, and the folders depended on each other in the wrong direction: `db/` and `eval/` imported types from `agent/`. The agent and the API are also different kinds of programs. The agent runs for a few minutes and exits, while the API runs all the time.

**Decision:** Split the code into a pnpm workspace:

- `apps/agent`: the pipeline, in `agent/`, `verify/`, `search/`, `lib/` and `eval/` folders.
- `packages/db`: Drizzle schema, migrations, client and run saving.
- `packages/shared`: the `Event` and `RunRecord` types.

Apps can import packages, but packages never import apps, and apps never import each other.

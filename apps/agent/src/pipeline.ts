import { NodeSDK } from "@opentelemetry/sdk-node";
import { LangfuseSpanProcessor } from "@langfuse/otel";
import { startActiveObservation } from "@langfuse/tracing";
import { closeDb, saveRunToDb } from "@berlin/db";
import type { RunRecord } from "@berlin/shared";

import { runAgent } from "./agent/agent.js";
import {
  debug,
  errorMessage,
  getLogFile,
  log,
  startRun,
  timer,
} from "./lib/logger.js";
import { saveRun } from "./lib/runFile.js";
import { verifyEvents } from "./verify/verifyEvents.js";
import { evalRun, printEvalReport } from "./eval/ruleBasedEval.js";
import { saveEvalReport } from "./eval/evalResults.js";

const ONE_DAY = 1000 * 60 * 60 * 24;
const ONE_WEEK = ONE_DAY * 7;

(async () => {
  const sdk = new NodeSDK({
    spanProcessors: [new LangfuseSpanProcessor()],
  });
  sdk.start();

  const runName = startRun();
  const elapsed = timer();

  try {
    const today = new Date();

    // 7-day window from tomorrow, as YYYY-MM-DD in Berlin time
    const from = new Date(today.getTime() + ONE_DAY).toLocaleDateString(
      "en-CA",
      { timeZone: "Europe/Berlin" },
    );
    const to = new Date(today.getTime() + ONE_WEEK).toLocaleDateString(
      "en-CA",
      { timeZone: "Europe/Berlin" },
    );

    // TODO: test
    // const from = "2026-11-30";
    // const to = "2026-12-06";

    const events = await startActiveObservation(
      "berlin-events-run",
      async (span) => {
        span.update({ input: { from, to } });

        // Step 1: the agent finds events.
        const foundEvents = await runAgent({ from, to });
        // Step 2: code checks every event (link, dates) with one search each.
        const verifiedEvents = await verifyEvents(foundEvents, { from, to });

        span.update({ output: { events: verifiedEvents.length } });
        return verifiedEvents;
      },
    );
    console.log("result", events);

    // Step 3: save to apps/agent/runs/.
    const runRecord: RunRecord = {
      runName,
      from,
      to,
      createdAt: new Date().toISOString(),
      events,
    };
    const runFile = saveRun(runRecord);
    log("run_saved", { path: runFile, events: events.length });

    // Also save to Postgres. The JSON file above is already written,
    // so a DB error is logged but doesn't fail the run.
    try {
      await saveRunToDb(runRecord);
      log("run_saved_db", { runName });
    } catch (e) {
      log("run_save_db_failed", { error: errorMessage(e) });
    }
    log("log_file", { path: getLogFile() });

    // Step 4: rule-based evals.
    try {
      const report = await evalRun(runRecord);
      printEvalReport(report);
      const evalFile = saveEvalReport(report);
      log("eval_saved", { path: evalFile, summaries: report.summaries });
    } catch (e) {
      log("eval_failed", { error: errorMessage(e) });
    }
  } catch (e) {
    log("run_failed", { error: errorMessage(e), tookMs: elapsed() });
    debug("run_failed_stack", e instanceof Error ? e.stack : String(e));
    log("log_file", { path: getLogFile() });
    process.exitCode = 1;
  } finally {
    await closeDb();
    await sdk.shutdown();
  }
})();

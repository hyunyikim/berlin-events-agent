import type { Event } from "../agent/types.js";
import type { RunRecord } from "../agent/runs.js";
import type {
  EvalName,
  EvalSummary,
  EventEvalResult,
  RunEvalReport,
} from "./types.js";

const LINK_TIMEOUT_MS = 5000;

function makeResult(evalName: EvalName, event: Event, eventIndex: number) {
  return (pass: boolean, reason?: string): EventEvalResult => ({
    evalName,
    eventIndex,
    eventTitle: event.title,
    pass,
    ...(reason ? { reason } : {}),
  });
}

function evalDateInRange(
  event: Event,
  eventIndex: number,
  { from, to }: { from: string; to: string },
): EventEvalResult {
  const result = makeResult("date_in_range", event, eventIndex);
  const { startDate, endDate } = event;

  if (!startDate) {
    return result(false, "startDate missing");
  }

  // ISO dates (YYYY-MM-DD) compare correctly as strings.
  const lastDate = endDate ?? startDate;
  if (lastDate < from || startDate > to) {
    return result(
      false,
      `${startDate} to ${lastDate} is outside ${from} to ${to}`,
    );
  }
  return result(true);
}

async function evalLinkWorks(
  event: Event,
  eventIndex: number,
): Promise<EventEvalResult> {
  const result = makeResult("link_works", event, eventIndex);

  try {
    // HEAD is cheap, but some sites reject it, so fall back to GET.
    const headRes = await fetch(event.link, {
      method: "HEAD",
      signal: AbortSignal.timeout(LINK_TIMEOUT_MS),
    });
    if (headRes.ok) return result(true);

    const getRes = await fetch(event.link, {
      method: "GET",
      signal: AbortSignal.timeout(LINK_TIMEOUT_MS),
    });
    if (getRes.ok) return result(true);

    return result(false, `HEAD ${headRes.status}, GET ${getRes.status}`);
  } catch (e) {
    return result(false, e instanceof Error ? e.message : String(e));
  }
}

export function summarizeEvals(results: EventEvalResult[]): EvalSummary[] {
  const evalNames = [...new Set(results.map((r) => r.evalName))];

  return evalNames.map((evalName) => {
    const forEval = results.filter((r) => r.evalName === evalName);
    const failed = forEval.filter((r) => !r.pass);
    return {
      evalName,
      passed: forEval.length - failed.length,
      total: forEval.length,
      failedEventIndexes: failed.map((r) => r.eventIndex),
    };
  });
}

// Runs every rule-based eval on a run. Pure logic: no file reading or printing.
export async function evalRun(run: RunRecord): Promise<RunEvalReport> {
  const dateResults = run.events.map((event, i) =>
    evalDateInRange(event, i, run),
  );
  const linkResults = await Promise.all(
    run.events.map((event, i) => evalLinkWorks(event, i)),
  );

  const results = [...dateResults, ...linkResults];
  return {
    runName: run.runName,
    evaluatedAt: new Date().toISOString(),
    summaries: summarizeEvals(results),
    results,
  };
}

export function printEvalReport(report: RunEvalReport): void {
  console.table(
    report.summaries.map((s) => ({
      eval: s.evalName,
      passed: s.passed,
      total: s.total,
      passRate:
        s.total === 0 ? "-" : `${Math.round((s.passed / s.total) * 100)}%`,
      failed: s.failedEventIndexes.join(", "),
    })),
  );
}

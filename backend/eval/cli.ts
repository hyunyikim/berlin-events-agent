// Re-run the rule-based evals on a saved run file.
// Usage: pnpm eval runs/<runName>.json
import { readFile } from "node:fs/promises";

import type { RunRecord } from "../agent/runs.js";
import { evalRun, printEvalReport } from "./ruleBasedEval.js";
import { saveEvalReport } from "./evalResults.js";

const filePath = process.argv[2];
if (!filePath) {
  console.error("Usage: pnpm eval runs/<runName>.json");
  process.exit(1);
}

const run = JSON.parse(await readFile(filePath, "utf-8")) as RunRecord;
console.log(
  `Run ${run.runName}: ${run.events.length} events, ${run.from} to ${run.to}`,
);

const report = await evalRun(run);
printEvalReport(report);
console.log("saved", saveEvalReport(report));

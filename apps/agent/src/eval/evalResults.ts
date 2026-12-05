import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";

import type { RunEvalReport } from "./types.js";

// Kept separate from runs/: a run is raw agent output, an eval report is a
// judgment about it that we re-create whenever the evals change.
const EVAL_RESULTS_DIR = fileURLToPath(
  new URL("../../eval-results/", import.meta.url),
);

export function saveEvalReport(report: RunEvalReport): string {
  mkdirSync(EVAL_RESULTS_DIR, { recursive: true });

  const file = join(EVAL_RESULTS_DIR, `${report.runName}.json`);
  writeFileSync(file, JSON.stringify(report, null, 2));
  return file;
}

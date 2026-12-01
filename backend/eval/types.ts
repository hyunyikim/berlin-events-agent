export type EvalName = "date_in_range" | "link_works";

export type EventEvalResult = {
  evalName: EvalName;
  eventIndex: number;
  eventTitle: string;
  pass: boolean;
  reason?: string;
};

export type EvalSummary = {
  evalName: EvalName;
  passed: number;
  total: number;
  failedEventIndexes: number[];
};

export type RunEvalReport = {
  runName: string;
  evaluatedAt: string;
  summaries: EvalSummary[];
  results: EventEvalResult[];
};

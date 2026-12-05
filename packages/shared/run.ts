import type { EventList } from "./event.js";

// One agent run: the date window it searched and the events it found.
export type RunRecord = {
  runName: string;
  from: string;
  to: string;
  createdAt: string;
  events: EventList;
};

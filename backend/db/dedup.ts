import type { Event } from "../agent/types.js";

// Query params added by search engines, ads and social sites.
// They never change which page you get, so they're dropped.
const TRACKING_PARAMS = new Set([
  "fbclid",
  "gclid",
  "msclkid",
  "ref",
  "ref_src",
]);

function isTrackingParam(name: string): boolean {
  return name.startsWith("utm_") || TRACKING_PARAMS.has(name);
}

export function normalizeLink(link: string): string {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return link.trim();
  }

  const host = url.hostname.replace(/^www\./, "");

  for (const name of [...url.searchParams.keys()]) {
    if (isTrackingParam(name)) url.searchParams.delete(name);
  }
  url.searchParams.sort();

  const path = url.pathname.replace(/\/+$/, "");

  return host + path + url.search;
}

// Same page + same start date = same event. The date stays in the key
// because one venue page can list the event again on another day.
export function generateDedupKey(
  event: Pick<Event, "link" | "startDate">,
): string {
  return `${normalizeLink(event.link)}|${event.startDate}`;
}

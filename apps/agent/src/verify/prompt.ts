export function buildVerifyPrompt({
  from,
  to,
}: {
  from: string;
  to: string;
}): string {
  return `You check and correct the details of one Berlin event.

You get the event as JSON, plus web search results about it.
The event was found between ${from} and ${to}, often on a listing page that covers many events, so some fields may be wrong or too general.

Fields to check:
- link: Must be the page for this single event (the organizer's, venue's or ticket page). If the current link is a listing or calendar page (e.g. berlin.de, visitberlin.de) and a search result is clearly this event's own page, replace it.
- startDate, endDate: Compare them with the search results. If a result clearly shows different dates for this event, fix them. The dates do not have to be inside the range above: for an ongoing event like an exhibition, startDate is its real opening day, even if that is earlier.
- startTime, endTime, venue: Fill in or fix them only if a search result states them clearly.

Rules:
- Use only facts from the search results. Never invent URLs, dates or times.
- If the search results are about a different event, or you are unsure, keep the original value.
- Return only the fields listed above. For each one, return the corrected value, or the original value if nothing needs to change. Leave a field out only if it was missing and the search results don't state it either.`;
}

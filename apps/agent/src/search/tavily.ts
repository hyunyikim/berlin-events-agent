import { tavily } from "@tavily/core";
import { debug, errorMessage, log, timer } from "../lib/logger.js";

const TAVILY_API_KEY = process.env.TAVILY_API_KEY;
if (!TAVILY_API_KEY) {
  throw Error("TAVILY_API_KEY is not set.");
}

const TAVILY_MAX_RESULTS = 5;

// City portals that list many Berlin events. Good for discovering events,
// but bad for verifying one event: there we want the organizer's own page.
const BERLIN_PORTAL_DOMAINS = ["visitberlin.de", "berlin.de"];

const tavilyClient = tavily({ apiKey: TAVILY_API_KEY });

export async function webSearch({
  query,
  maxResults = TAVILY_MAX_RESULTS,
  preferBerlinPortals = true,
}: {
  query: string;
  maxResults?: number;
  preferBerlinPortals?: boolean;
}): Promise<string> {
  const elapsed = timer();

  let response;
  try {
    response = await tavilyClient.search(query, {
      maxResults,
      // chunksPerSource: 1,
      // searchDepth: "advanced",
      // includeRawContent: "markdown",
      ...(preferBerlinPortals
        ? {
            includeDomains: BERLIN_PORTAL_DOMAINS,
            includeDomainsMode: "prefer" as const,
          }
        : {}),
      // excludeDomains: ["eventbrite.com", "eventcartel.com", "ticketmaster.de"],
    });
  } catch (e) {
    log("search_error", { query, error: errorMessage(e), tookMs: elapsed() });
    throw e;
  }

  const searchResultArray = response.results.map((item) => ({
    title: item.title,
    url: item.url,
    content: item.content,
  }));

  // results=0 is worth noticing: the model gets nothing to work with.
  log("search_done", {
    query,
    results: searchResultArray.length,
    urls: searchResultArray.map((r) => r.url),
    tookMs: elapsed(),
  });
  // The full titles and text snippets: log file only (or LOG_LEVEL=debug).
  debug("search_results", searchResultArray);

  return JSON.stringify(searchResultArray);
}

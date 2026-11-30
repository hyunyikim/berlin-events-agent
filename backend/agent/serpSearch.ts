import { getJson } from "serpapi";
import { debug, errorMessage, log, timer } from "./logger.js";
import { SERP_RESULT_LIMIT } from "./constants.js";

type OrganicResult = {
  title: string;
  link: string;
  snippet?: string;
};

const SERP_API_KEY = process.env.SERP_API_KEY;
if (!SERP_API_KEY) {
  throw Error("SERP_API_KEY is not set.");
}

export async function serpWebSearch({
  query,
}: {
  query: string;
}): Promise<string> {
  const elapsed = timer();

  let response;
  try {
    response = await getJson({
      api_key: SERP_API_KEY,
      engine: "google",
      q: query,
      hl: "de",
      gl: "de",
      location: "Germany",
    });
  } catch (e) {
    log("serp_search_error", {
      query,
      error: errorMessage(e),
      tookMs: elapsed(),
    });
    throw e;
  }

  const organicResults: OrganicResult[] = response?.organic_results ?? [];
  const searchResultArray = organicResults
    .slice(0, SERP_RESULT_LIMIT)
    .map((item) => ({
      title: item.title,
      link: item.link,
      snippet: item.snippet,
    }));

  log("serp_search_done", {
    query,
    results: searchResultArray.length,
    urls: searchResultArray.map((r) => r.link),
    tookMs: elapsed(),
  });

  debug("serp_search_results", searchResultArray);

  return JSON.stringify(searchResultArray);
}

import { SearchResult } from "../types/chat";
import { fetchWithTimeout, isAbortError } from "./network";

const PRIMARY_SEARCH_TIMEOUT_MS = 3500;
const FALLBACK_SEARCH_TIMEOUT_MS = 2500;
const MAX_RESULTS = 5;

export interface SearchApi {
  search(query: string, signal?: AbortSignal): Promise<SearchOutcome>;
}

export interface SearchOutcome {
  status: "success" | "degraded" | "fatal";
  results: SearchResult[];
  notices: string[];
}

interface DuckDuckGoTopic {
  Text?: string;
  FirstURL?: string;
  Topics?: DuckDuckGoTopic[];
}

interface DuckDuckGoResponse {
  AbstractText?: string;
  AbstractURL?: string;
  Heading?: string;
  RelatedTopics?: DuckDuckGoTopic[];
}

function normalizeWhitespace(input: string): string {
  return input.replace(/\s+/g, " ").trim();
}

function decodeXmlEntities(input: string): string {
  return normalizeWhitespace(
    input
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code))),
  );
}

function extractXmlTag(block: string, tagName: string): string {
  const match = block.match(new RegExp(`<${tagName}>([\\s\\S]*?)<\\/${tagName}>`, "i"));
  return decodeXmlEntities(match?.[1] ?? "");
}

function flattenTopics(topics: DuckDuckGoTopic[] = []): DuckDuckGoTopic[] {
  return topics.flatMap((topic) => (topic.Topics ? flattenTopics(topic.Topics) : [topic]));
}

function dedupeResults(results: SearchResult[]): SearchResult[] {
  const seen = new Set<string>();
  return results.filter((result) => {
    if (!result.url || seen.has(result.url)) {
      return false;
    }

    seen.add(result.url);
    return true;
  });
}

function parseBingRss(payload: string): SearchResult[] {
  return dedupeResults(
    Array.from(payload.matchAll(/<item>([\s\S]*?)<\/item>/gi))
      .slice(0, MAX_RESULTS)
      .flatMap((match, index) => {
        const item = match[1];
        const title = extractXmlTag(item, "title");
        const url = extractXmlTag(item, "link");
        const snippet = extractXmlTag(item, "description");

        if (!title || !url) {
          return [];
        }

        return [
          {
            id: `bing-${index}`,
            title,
            snippet: snippet || title,
            url,
          },
        ];
      }),
  );
}

function success(results: SearchResult[] = []): SearchOutcome {
  return {
    status: "success",
    results,
    notices: [],
  };
}

function degraded(notice: string): SearchOutcome {
  return {
    status: "degraded",
    results: [],
    notices: [notice],
  };
}

function fatal(notice: string): SearchOutcome {
  return {
    status: "fatal",
    results: [],
    notices: [notice],
  };
}

async function searchBing(fetchImpl: typeof fetch, query: string, signal?: AbortSignal): Promise<SearchResult[]> {
  const response = await fetchWithTimeout(
    fetchImpl,
    `https://www.bing.com/search?q=${encodeURIComponent(query)}&format=rss`,
    PRIMARY_SEARCH_TIMEOUT_MS,
    signal,
    {
      headers: {
        Accept: "application/rss+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.5",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Bing search failed with status ${response.status}.`);
  }

  return parseBingRss(await response.text());
}

async function searchDuckDuckGo(fetchImpl: typeof fetch, query: string, signal?: AbortSignal): Promise<SearchResult[]> {
  const response = await fetchWithTimeout(
    fetchImpl,
    `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`,
    FALLBACK_SEARCH_TIMEOUT_MS,
    signal,
  );

  if (!response.ok) {
    throw new Error(`DuckDuckGo search failed with status ${response.status}.`);
  }

  const payload = (await response.json()) as DuckDuckGoResponse;
  const results: SearchResult[] = [];

  if (payload.AbstractText && payload.AbstractURL) {
    results.push({
      id: "ddg-abstract",
      title: payload.Heading || query,
      snippet: payload.AbstractText,
      url: payload.AbstractURL,
    });
  }

  flattenTopics(payload.RelatedTopics)
    .slice(0, MAX_RESULTS)
    .forEach((topic, index) => {
      if (topic.Text && topic.FirstURL) {
        results.push({
          id: `ddg-${index}`,
          title: topic.Text.split(" - ")[0] || `Result ${index + 1}`,
          snippet: topic.Text,
          url: topic.FirstURL,
        });
      }
    });

  return dedupeResults(results);
}

export function createSearchApi(fetchOrSeed?: typeof fetch | SearchResult[], maybeSeed?: SearchResult[]): SearchApi {
  const fetchImpl = Array.isArray(fetchOrSeed) || !fetchOrSeed ? fetch : fetchOrSeed;
  const seed = Array.isArray(fetchOrSeed) ? fetchOrSeed : maybeSeed;

  return {
    async search(query: string, signal?: AbortSignal) {
      if (!query.trim()) {
        return success();
      }

      if (seed) {
        return success(seed);
      }

      let lastError: unknown = null;

      try {
        const bingResults = await searchBing(fetchImpl, query, signal);
        if (bingResults.length) {
          return success(bingResults);
        }
      } catch (error) {
        if (isAbortError(error)) {
          throw error;
        }

        lastError = error;
      }

      try {
        const duckDuckGoResults = await searchDuckDuckGo(fetchImpl, query, signal);
        if (duckDuckGoResults.length) {
          return success(duckDuckGoResults);
        }

        return success();
      } catch (error) {
        if (isAbortError(error)) {
          throw error;
        }

        lastError = error;
      }

      if (!lastError) {
        return success();
      }

      const message = lastError instanceof Error ? lastError.message : "Unknown search error.";
      if (/4\d\d/.test(message)) {
        return fatal("Web search is unavailable for this request, so I continued without network results.");
      }

      if (/timed out/i.test(message)) {
        return degraded("Web search timed out, so I continued without fresh network results.");
      }

      return degraded("Web search could not reach the network, so I continued without fresh results.");
    },
  };
}

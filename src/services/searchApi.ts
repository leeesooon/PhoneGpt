import { SearchResult } from "../types/chat";
import { fetchWithTimeout, isAbortError } from "./network";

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

function flattenTopics(topics: DuckDuckGoTopic[] = []): DuckDuckGoTopic[] {
  return topics.flatMap((topic) => (topic.Topics ? flattenTopics(topic.Topics) : [topic]));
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

      try {
        const response = await fetchWithTimeout(
          fetchImpl,
          `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`,
          6500,
          signal,
        );

        if (!response.ok) {
          if (response.status >= 400 && response.status < 500 && response.status !== 429) {
            return fatal("Web search is unavailable for this request, so I continued without network results.");
          }

          return degraded("Web search is temporarily unavailable, so I continued without network results.");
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
          .slice(0, 5)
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

        return success(results);
      } catch (error) {
        if (isAbortError(error)) {
          throw error;
        }

        const message = error instanceof Error ? error.message : "Unknown search error.";
        if (/timed out/i.test(message)) {
          return degraded("Web search timed out, so I continued without fresh network results.");
        }

        return degraded("Web search could not reach the network, so I continued without fresh results.");
      }
    },
  };
}

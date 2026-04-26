import { vi } from "vitest";
import { createSearchApi } from "../../src/services/searchApi";

describe("search api", () => {
  it("uses Bing RSS results when available", async () => {
    const fetchStub = vi.fn(async (url: string) => {
      if (url.includes("format=rss")) {
        return new Response(
          "<?xml version=\"1.0\"?><rss><channel><item><title>Alpha</title><link>https://example.com/a</link><description>First result</description></item><item><title>Beta</title><link>https://example.com/b</link><description>Second result</description></item></channel></rss>",
        );
      }

      throw new Error("DuckDuckGo should not be called when Bing succeeds.");
    });

    const result = await createSearchApi(fetchStub as typeof fetch).search("test query");

    expect(result.status).toBe("success");
    expect(result.results).toEqual([
      {
        id: "bing-0",
        title: "Alpha",
        snippet: "First result",
        url: "https://example.com/a",
      },
      {
        id: "bing-1",
        title: "Beta",
        snippet: "Second result",
        url: "https://example.com/b",
      },
    ]);
    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it("falls back to DuckDuckGo when Bing fails", async () => {
    const fetchStub = vi.fn(async (url: string) => {
      if (url.includes("format=rss")) {
        throw new Error("Network request failed");
      }

      return new Response(
        JSON.stringify({
          Heading: "OpenAI",
          AbstractText: "OpenAI summary",
          AbstractURL: "https://example.com/openai",
          RelatedTopics: [],
        }),
        {
          headers: { "Content-Type": "application/json" },
        },
      );
    });

    const result = await createSearchApi(fetchStub as typeof fetch).search("OpenAI latest news");

    expect(result.status).toBe("success");
    expect(result.results).toEqual([
      {
        id: "ddg-abstract",
        title: "OpenAI",
        snippet: "OpenAI summary",
        url: "https://example.com/openai",
      },
    ]);
    expect(fetchStub).toHaveBeenCalledTimes(2);
  });
});

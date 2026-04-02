import { WebPageSummary } from "../types/chat";
import { createAbortError, fetchWithTimeout, isAbortError } from "./network";

export interface WebpageService {
  summarize(url: string, signal?: AbortSignal): Promise<WebPageSummary>;
}

const DIRECT_TIMEOUT_MS = 6500;
const READER_TIMEOUT_MS = 6500;
const MAX_WEBPAGE_CHARS = 5000;
const MIN_DIRECT_CONTENT_LENGTH = 120;

export function extractUrlsFromText(content: string, maxUrls = 2): string[] {
  return Array.from(
    new Set((content.match(/https?:\/\/[^\s)]+/g) ?? []).map((item) => item.replace(/[.,]$/, ""))),
  ).slice(0, maxUrls);
}

export class WebpageReadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WebpageReadError";
  }
}

function stripHtml(input: string): string {
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTitle(html: string, fallbackUrl: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return stripHtml(match?.[1] ?? "") || fallbackUrl;
}

async function readDirectPage(fetchImpl: typeof fetch, url: string, signal?: AbortSignal) {
  const response = await fetchWithTimeout(fetchImpl, url, DIRECT_TIMEOUT_MS, signal, {
    headers: {
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
  });

  if (!response.ok) {
    throw new WebpageReadError(`Failed to load webpage: ${response.status}`);
  }

  const html = await response.text();
  return {
    title: extractTitle(html, url),
    markdown: stripHtml(html).slice(0, MAX_WEBPAGE_CHARS),
  };
}

async function readViaReader(fetchImpl: typeof fetch, url: string, signal?: AbortSignal) {
  const readerUrl = `https://r.jina.ai/http://${url.replace(/^https?:\/\//, "")}`;
  const response = await fetchWithTimeout(fetchImpl, readerUrl, READER_TIMEOUT_MS, signal);

  if (!response.ok) {
    throw new WebpageReadError(`Reader failed: ${response.status}`);
  }

  const text = await response.text();
  const cleaned = text.trim().slice(0, MAX_WEBPAGE_CHARS);
  return {
    title: cleaned.split("\n")[0]?.replace(/^Title:\s*/i, "") || url,
    markdown: cleaned,
  };
}

export function createWebpageService(fetchImpl: typeof fetch = fetch): WebpageService {
  return {
    async summarize(url: string, signal?: AbortSignal) {
      if (signal?.aborted) {
        throw createAbortError();
      }

      try {
        const direct = await readDirectPage(fetchImpl, url, signal);
        if (direct.markdown.length >= MIN_DIRECT_CONTENT_LENGTH) {
          return {
            url,
            title: direct.title,
            markdown: direct.markdown,
          };
        }
      } catch (error) {
        if (isAbortError(error)) {
          throw error;
        }

        // fall through to reader mode
      }

      if (signal?.aborted) {
        throw createAbortError();
      }

      try {
        const reader = await readViaReader(fetchImpl, url, signal);
        return {
          url,
          title: reader.title,
          markdown: reader.markdown,
        };
      } catch (error) {
        if (isAbortError(error)) {
          throw error;
        }

        const message = error instanceof Error ? error.message : "Failed to read webpage.";
        if (/timed out/i.test(message)) {
          throw new WebpageReadError(`Webpage read timed out for ${url}`);
        }

        throw new WebpageReadError(`Failed to read webpage content for ${url}`);
      }
    },
  };
}

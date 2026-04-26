import { ApiConfig, Attachment, Message } from "../types/chat";
import {
  fetchWithTimeout as fetchWithRequestTimeout,
  TimeoutError,
} from "./network";

export class ChatApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "ChatApiError";
    this.status = status;
  }
}

export interface BuiltApiMessage {
  role: Message["role"];
  content:
    | string
    | Array<
        | { type: "text"; text: string }
        | { type: "image_url"; image_url: { url: string } }
      >;
}

export interface StreamChunk {
  delta?: string;
  done?: boolean;
}

export interface ChatApi {
  streamChat(params: {
    config: ApiConfig;
    messages: Message[];
    signal?: AbortSignal;
    onChunk: (chunk: string) => void;
    temperature?: number;
    maxTokens?: number;
  }): Promise<{ content: string }>;
  testConnection(config: ApiConfig): Promise<{ ok: true; models: string[] }>;
}

interface OpenAIChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
}

interface OpenAIModelsResponse {
  data?: Array<{ id: string }>;
}

function getPreferredFetch(): typeof fetch {
  if (typeof navigator !== "undefined" && navigator.product === "ReactNative") {
    try {
      return (require("expo/fetch") as { fetch: typeof fetch }).fetch;
    } catch {
      return fetch;
    }
  }

  return fetch;
}

function isLocalHostname(hostname: string): boolean {
  return ["localhost", "127.0.0.1", "10.0.2.2", "::1"].includes(hostname);
}

function validateBaseUrl(baseUrl: string): string {
  let parsed: URL;

  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new ChatApiError("Invalid Base URL. Include the full https://... address.", 400);
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new ChatApiError("Base URL must start with http:// or https://", 400);
  }

  if (
    parsed.protocol === "http:" &&
    typeof navigator !== "undefined" &&
    navigator.product === "ReactNative" &&
    !isLocalHostname(parsed.hostname)
  ) {
    throw new ChatApiError(
      "This mobile app usually needs an HTTPS API endpoint. For local HTTP services, use a tunnel or an emulator-accessible host.",
      400,
    );
  }

  return parsed.toString().replace(/\/+$/, "");
}

function extractStreamDelta(payload: unknown): string {
  const parsed = payload as {
    delta?: string;
    content?: string;
    text?: string;
    output_text?: string;
    choices?: Array<{
      text?: string;
      message?: { content?: string | Array<{ text?: string; type?: string }> };
      delta?: { content?: string | Array<{ text?: string; type?: string }> };
    }>;
  };

  if (typeof parsed.delta === "string") {
    return parsed.delta;
  }

  if (typeof parsed.content === "string") {
    return parsed.content;
  }

  if (typeof parsed.text === "string") {
    return parsed.text;
  }

  if (typeof parsed.output_text === "string") {
    return parsed.output_text;
  }

  const choice = parsed.choices?.[0];
  const value = choice?.delta?.content ?? choice?.message?.content ?? choice?.text;
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => item.text ?? "").join("");
  }

  return "";
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  timeoutMs: number,
  signal?: AbortSignal,
  init?: RequestInit,
) {
  try {
    return await fetchWithRequestTimeout(fetchImpl, url, timeoutMs, signal, init);
  } catch (error) {
    if (error instanceof TimeoutError) {
      throw new ChatApiError("Request timed out. Check your API URL, key, or network.");
    }

    if (
      error instanceof Error &&
      /(Network request failed|fetch failed|network request failed)/i.test(error.message)
    ) {
      throw new ChatApiError(
        "Network request failed. Check whether the API URL is reachable from your phone or emulator. Mobile apps usually need HTTPS endpoints.",
      );
    }

    throw error;
  }
}

async function readErrorDetail(response: Response): Promise<string> {
  const text = await response.text();

  try {
    const parsed = JSON.parse(text) as { error?: { message?: string }; message?: string };
    return parsed.error?.message || parsed.message || text;
  } catch {
    return text;
  }
}

export function buildApiMessages(messages: Message[]): BuiltApiMessage[] {
  return messages.map((message) => {
    const attachments = serializeAttachments(message.attachments);
    const documentParts = serializeDocumentAttachments(message.attachments);
    return {
      role: message.role,
      content: attachments.length || documentParts.length
        ? [{ type: "text" as const, text: message.content || "[Attached content]" }, ...documentParts, ...attachments]
        : message.content,
    };
  });
}

function serializeAttachments(attachments?: Attachment[]) {
  return (attachments ?? [])
    .filter((attachment) => attachment.kind === "image")
    .map((attachment) => ({
      type: "image_url" as const,
      image_url: { url: attachment.dataUri || attachment.uri },
    }));
}

function serializeDocumentAttachments(attachments?: Attachment[]) {
  return (attachments ?? [])
    .filter((attachment) => attachment.kind === "document")
    .map((attachment) => ({
      type: "text" as const,
      text: `Attached document: ${attachment.name}\n${attachment.extractedText || "Document attached with no extracted text."}`,
    }));
}

export function parseSseTextStream(payload: string): StreamChunk[] {
  return payload
    .split("\n\n")
    .map((row) => row.trim())
    .filter(Boolean)
    .map((row) => row.replace(/^data:\s*/, ""))
    .filter((row) => row.length > 0)
    .map((row) => {
      if (row === "[DONE]") {
        return { done: true };
      }

      const parsed = JSON.parse(row) as unknown;
      return { delta: extractStreamDelta(parsed) };
    });
}

export function extractAssistantText(response: OpenAIChatCompletionResponse): string {
  const content = response.choices?.[0]?.message?.content;
  if (typeof content === "string") {
    return content;
  }

  if (Array.isArray(content)) {
    return content
      .filter((item) => item.type === "text")
      .map((item) => item.text ?? "")
      .join("");
  }

  return "";
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, "");
}

function getJsonHeaders(config: ApiConfig) {
  return {
    "Content-Type": "application/json",
    ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
  };
}

function chunkText(content: string): string[] {
  if (!content) {
    return [""];
  }

  const words = content.split(/(\s+)/).filter(Boolean);
  if (words.length <= 1) {
    return [content];
  }

  const chunks: string[] = [];
  for (let index = 0; index < words.length; index += 8) {
    chunks.push(words.slice(index, index + 8).join(""));
  }
  return chunks;
}

async function streamSseResponse(
  response: Response,
  signal: AbortSignal | undefined,
  onChunk: (chunk: string) => void,
): Promise<string> {
  if (!response.body) {
    const payload = await response.text();
    let fullText = "";
    for (const chunk of parseSseTextStream(payload)) {
      if (chunk.done) {
        break;
      }
      if (chunk.delta) {
        onChunk(chunk.delta);
        fullText += chunk.delta;
      }
    }
    return fullText;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let fullText = "";
  let buffer = "";

  while (true) {
    if (signal?.aborted) {
      throw new ChatApiError("Request aborted.");
    }

    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split(/\r?\n\r?\n/);
    buffer = blocks.pop() ?? "";

    for (const block of blocks) {
      for (const chunk of parseSseTextStream(block)) {
        if (chunk.done) {
          return fullText;
        }
        if (chunk.delta) {
          onChunk(chunk.delta);
          fullText += chunk.delta;
        }
      }
    }
  }

  if (buffer.trim()) {
    for (const chunk of parseSseTextStream(buffer)) {
      if (chunk.delta) {
        onChunk(chunk.delta);
        fullText += chunk.delta;
      }
    }
  }

  return fullText;
}

export function createOpenAICompatibleChatApi(fetchImpl: typeof fetch = getPreferredFetch()): ChatApi {
  return {
    async streamChat({ config, messages, signal, onChunk, temperature, maxTokens }) {
      if (!config.baseUrl || !config.modelId) {
        throw new ChatApiError("Missing API base URL or model.", 400);
      }

      if (!config.apiKey) {
        throw new ChatApiError("Missing API key. Add it in Settings.", 401);
      }

      const baseUrl = validateBaseUrl(config.baseUrl);

      const response = await fetchWithTimeout(
        fetchImpl,
        `${baseUrl}/chat/completions`,
        45000,
        signal,
        {
          method: "POST",
          headers: getJsonHeaders(config),
          body: JSON.stringify({
            model: config.modelId,
            messages: buildApiMessages(messages),
            temperature: temperature ?? 0.7,
            max_tokens: maxTokens ?? 2048,
            stream: true,
          }),
        },
      );

      if (!response.ok) {
        const detail = await readErrorDetail(response);
        throw new ChatApiError(detail || "Chat request failed.", response.status);
      }

      const contentType = response.headers.get("content-type") ?? "";
      let content = "";

      if (contentType.includes("text/event-stream")) {
        content = await streamSseResponse(response, signal, onChunk);
      } else {
        const payload = (await response.json()) as OpenAIChatCompletionResponse;
        content = extractAssistantText(payload);
      for (const chunk of chunkText(content)) {
          if (signal?.aborted) {
            throw new ChatApiError("Request aborted.");
          }
          onChunk(chunk);
        }
      }

      if (!content.trim()) {
        throw new ChatApiError(
          "The model returned an empty response. Check whether this provider supports the selected model and chat-completions format.",
        );
      }

      return { content };
    },
    async testConnection(config) {
      if (!config.baseUrl) {
        throw new ChatApiError("Missing API base URL.", 400);
      }

      if (!config.apiKey) {
        throw new ChatApiError("Missing API key.", 401);
      }

      const baseUrl = validateBaseUrl(config.baseUrl);

      const response = await fetchWithTimeout(
        fetchImpl,
        `${baseUrl}/models`,
        15000,
        undefined,
        {
          method: "GET",
          headers: getJsonHeaders(config),
        },
      );

      if (!response.ok) {
        const detail = await readErrorDetail(response);
        throw new ChatApiError(detail || "Failed to fetch models.", response.status);
      }

      const payload = (await response.json()) as OpenAIModelsResponse;
      return {
        ok: true as const,
        models: payload.data?.map((item) => item.id) ?? config.provider.models,
      };
    },
  };
}

export function createMockChatApi(script?: string[]): ChatApi {
  return {
    async streamChat({ messages, onChunk, signal }) {
      const chunks = script ?? [`Response to: ${messages[messages.length - 1]?.content ?? ""}`];
      let content = "";

      for (const chunk of chunks) {
        if (signal?.aborted) {
          throw new ChatApiError("Request aborted.");
        }
        onChunk(chunk);
        content += chunk;
      }

      return { content };
    },
    async testConnection(config) {
      if (!config.baseUrl || !config.modelId) {
        throw new ChatApiError("Invalid API config.", 400);
      }

      return {
        ok: true as const,
        models: config.provider.models,
      };
    },
  };
}

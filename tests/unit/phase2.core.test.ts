import {
  buildApiMessages,
  createOpenAICompatibleChatApi,
  parseSseTextStream,
} from "../../src/services/chatApi";
import { createChatStore } from "../../src/store/chatStore";
import { DEFAULT_SETTINGS, resolveApiConfig } from "../../src/types/chat";
import { createMessage } from "../../src/utils/conversation";

describe("phase 2 shared core", () => {
  it("resolves active API config", () => {
    const config = resolveApiConfig(DEFAULT_SETTINGS);
    expect(config.modelId).toBe(DEFAULT_SETTINGS.activeModel.modelId);
  });

  it("serializes message content for API payloads", () => {
    const payload = buildApiMessages([
      createMessage({ role: "user", content: "hello" }),
    ]);
    expect(payload[0].content).toEqual("hello");
  });

  it("parses SSE chunks into deltas and done markers", () => {
    const chunks = parseSseTextStream('data: {"delta":"Hi"}\n\ndata: [DONE]');
    expect(chunks).toEqual([{ delta: "Hi" }, { done: true }]);
  });

  it("updates conversation title from first user message", () => {
    const store = createChatStore();
    const conversation = store.getState().ensureConversation();
    store.getState().appendMessage(
      conversation.id,
      createMessage({ role: "user", content: "Build a mobile migration plan" }),
    );
    const updated = store.getState().conversations.find((item) => item.id === conversation.id)!;
    expect(updated.title).toContain("Build a mobile migration plan");
  });

  it("calls an OpenAI-compatible endpoint and returns assistant text", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: "Hello from API",
              },
            },
          ],
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    ) as typeof fetch;
    const api = createOpenAICompatibleChatApi(fetchMock);
    const chunks: string[] = [];

    const result = await api.streamChat({
      config: resolveApiConfig({
        ...DEFAULT_SETTINGS,
        providers: [
          {
            ...DEFAULT_SETTINGS.providers[0],
            apiKey: "secret",
          },
        ],
      }),
      messages: [createMessage({ role: "user", content: "hello" })],
      onChunk: (chunk) => chunks.push(chunk),
    });

    expect(result.content).toBe("Hello from API");
    expect(chunks.join("")).toBe("Hello from API");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("streams SSE content progressively", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const encoder = new TextEncoder();
        controller.enqueue(
          encoder.encode('data: {"choices":[{"delta":{"content":"Hello"}}]}\n\n'),
        );
        controller.enqueue(
          encoder.encode('data: {"choices":[{"delta":{"content":" world"}}]}\n\n'),
        );
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      },
    });

    const fetchMock = vi.fn(async () =>
      new Response(stream, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      }),
    ) as typeof fetch;
    const api = createOpenAICompatibleChatApi(fetchMock);
    const chunks: string[] = [];

    const result = await api.streamChat({
      config: resolveApiConfig({
        ...DEFAULT_SETTINGS,
        providers: [
          {
            ...DEFAULT_SETTINGS.providers[0],
            apiKey: "secret",
          },
        ],
      }),
      messages: [createMessage({ role: "user", content: "hello" })],
      onChunk: (chunk) => chunks.push(chunk),
    });

    expect(result.content).toBe("Hello world");
    expect(chunks).toEqual(["Hello", " world"]);
  });
});

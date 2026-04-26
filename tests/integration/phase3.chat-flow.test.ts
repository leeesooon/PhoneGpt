import { ChatController } from "../../src/features/chat/chatController";
import { createMockChatApi } from "../../src/services/chatApi";
import { createOcrService } from "../../src/services/ocr";
import { createSearchApi } from "../../src/services/searchApi";
import { createWebpageService } from "../../src/services/webpage";
import { createChatStore } from "../../src/store/chatStore";
import { vi } from "vitest";

describe("phase 3 chat flow", () => {
  it("creates a conversation, streams a reply, and attaches sources", async () => {
    const store = createChatStore();
    store.getState().updateSettings((settings) => ({
      ...settings,
      search: { enabled: true, provider: "local" },
    }));
    const controller = new ChatController({
      store,
      chatApi: createMockChatApi(["Hello", " world"]),
      searchApi: createSearchApi([
        {
          id: "result-1",
          title: "What changed",
          snippet: "Context snippet",
          url: "https://example.com/result",
        },
      ]),
      ocrService: createOcrService(),
      webpageService: createWebpageService(async () => new Response("<title>Example</title><p>Body</p>")),
    });

    await controller.sendUserMessage({ content: "What changed?" });

    const conversation = store.getState().conversations[0];
    expect(conversation.messages).toHaveLength(2);
    expect(conversation.messages[1].content).toBe("Hello world");
    expect(conversation.messages[1].sources?.length).toBe(1);
    expect(store.getState().isGenerating).toBe(false);
  });

  it("stops generation and removes an empty assistant placeholder", async () => {
    const store = createChatStore();
    const controller = new ChatController({
      store,
      chatApi: {
        async streamChat({ signal }) {
          return await new Promise<{ content: string }>((resolve, reject) => {
            if (signal?.aborted) {
              reject(new Error("Request aborted."));
              return;
            }
            const timer = setTimeout(() => resolve({ content: "Late response" }), 100);
            signal?.addEventListener("abort", () => {
              clearTimeout(timer);
              reject(new Error("Request aborted."));
            });
          });
        },
        async testConnection() {
          return { ok: true as const, models: ["model-a"] };
        },
      },
      searchApi: createSearchApi([]),
      ocrService: createOcrService(),
      webpageService: createWebpageService(async () => new Response("<title>Example</title><p>Body</p>")),
    });

    const pending = controller.sendUserMessage({ content: "Stop this" });
    controller.stopGenerating();
    await pending;

    const conversation = store.getState().conversations[0];
    expect(conversation.messages).toHaveLength(1);
    expect(conversation.messages[0].content).toBe("Stop this");
    expect(store.getState().isGenerating).toBe(false);
  });

  it("surfaces provider errors instead of staying in thinking state", async () => {
    const store = createChatStore();
    const controller = new ChatController({
      store,
      chatApi: {
        async streamChat() {
          throw new Error("Missing API key. Add it in Settings.");
        },
        async testConnection() {
          return { ok: true as const, models: ["model-a"] };
        },
      },
      searchApi: createSearchApi([]),
      ocrService: createOcrService(),
      webpageService: createWebpageService(async () => new Response("<title>Example</title><p>Body</p>")),
    });

    await controller.sendUserMessage({ content: "Hello" });

    const assistant = store.getState().conversations[0].messages[1];
    expect(assistant.error).toContain("Missing API key");
    expect(assistant.isStreaming).toBe(false);
    expect(store.getState().isGenerating).toBe(false);
  });

  it("falls back to a normal answer when network search times out", async () => {
    vi.useFakeTimers();

    try {
      const store = createChatStore();
      store.getState().updateSettings((settings) => ({
        ...settings,
        search: { enabled: true, provider: "remote" },
      }));
      const controller = new ChatController({
        store,
        chatApi: createMockChatApi(["Fallback answer"]),
        searchApi: createSearchApi(async (_url, init) => {
          return await new Promise<Response>((_resolve, reject) => {
            const abort = () => {
              const error = new Error("Request aborted.");
              error.name = "AbortError";
              reject(error);
            };

            if (init?.signal?.aborted) {
              abort();
              return;
            }

            init?.signal?.addEventListener("abort", abort, { once: true });
          });
        }),
        ocrService: createOcrService(),
        webpageService: createWebpageService(async () => new Response("<title>Example</title><p>Body</p>")),
      });

      const pending = controller.sendUserMessage({ content: "Find the latest update" });
      await vi.advanceTimersByTimeAsync(7000);
      await pending;

      const assistant = store.getState().conversations[0].messages[1];
      expect(assistant.content).toBe("Fallback answer");
      expect(assistant.notes).toContain(
        "Web search timed out, so I continued without fresh network results.",
      );
      expect(store.getState().isGenerating).toBe(false);
      expect(store.getState().requestStage).toBe("completed");
    } finally {
      vi.useRealTimers();
    }
  });

  it("stops webpage reading without falling back to reader mode", async () => {
    let resolveFetchStart: () => void = () => undefined;
    const fetchStarted = new Promise<void>((resolve) => {
      resolveFetchStart = resolve;
    });
    const fetchSpy = vi.fn(async (_url: string, init?: RequestInit) => {
      resolveFetchStart();
      return await new Promise<Response>((_resolve, reject) => {
        const abort = () => {
          const error = new Error("Request aborted.");
          error.name = "AbortError";
          reject(error);
        };

        if (init?.signal?.aborted) {
          abort();
          return;
        }

        init?.signal?.addEventListener("abort", abort, { once: true });
      });
    });

    const store = createChatStore();
    const controller = new ChatController({
      store,
      chatApi: createMockChatApi(["Should not resolve"]),
      searchApi: createSearchApi([]),
      ocrService: createOcrService(),
      webpageService: createWebpageService(fetchSpy as typeof fetch),
    });

    const pending = controller.sendUserMessage({ content: "Read https://example.com/article" });
    await fetchStarted;
    controller.stopGenerating();
    await pending;

    const conversation = store.getState().conversations[0];
    expect(conversation.messages).toHaveLength(1);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(store.getState().isGenerating).toBe(false);
    expect(store.getState().requestStage).toBe("aborted");
  });

  it("skips keyword search for URL-only messages", async () => {
    const searchSpy = vi.fn(async () => ({
      status: "success" as const,
      results: [],
      notices: [],
    }));
    const store = createChatStore();
    store.getState().updateSettings((settings) => ({
      ...settings,
      search: { enabled: true, provider: "remote" },
    }));
    const controller = new ChatController({
      store,
      chatApi: createMockChatApi(["Summary ready"]),
      searchApi: {
        search: searchSpy,
      },
      ocrService: createOcrService(),
      webpageService: createWebpageService(
        async () =>
          new Response(
            "<title>Example</title><p>This page has enough content to be treated as a direct webpage read without falling back to another reader path.</p>",
          ),
      ),
    });

    await controller.sendUserMessage({ content: "https://example.com/article" });

    const assistant = store.getState().conversations[0].messages[1];
    expect(searchSpy).not.toHaveBeenCalled();
    expect(assistant.content).toBe("Summary ready");
    expect(store.getState().requestStage).toBe("completed");
  });
});

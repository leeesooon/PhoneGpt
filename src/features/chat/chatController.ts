import { ChatApi } from "../../services/chatApi";
import { createAbortError, isAbortError, linkAbortSignal } from "../../services/network";
import { OcrService } from "../../services/ocr";
import { SearchApi, SearchOutcome } from "../../services/searchApi";
import { extractUrlsFromText, WebpageService } from "../../services/webpage";
import { ChatStore } from "../../store/chatStore";
import {
  Attachment,
  Message,
  SearchResult,
  SourceReference,
  WebPageSummary,
  resolveApiConfig,
} from "../../types/chat";
import {
  buildSearchContext,
  createMessage,
  searchResultsToSources,
  trimMessagesForContext,
} from "../../utils/conversation";

export interface ChatControllerDeps {
  store: ChatStore;
  chatApi: ChatApi;
  searchApi: SearchApi;
  ocrService: OcrService;
  webpageService: WebpageService;
}

export class ChatController {
  private abortController: AbortController | null = null;
  private activeRequestToken: symbol | null = null;

  constructor(private readonly deps: ChatControllerDeps) {}

  async sendUserMessage(params: { content: string; attachments?: Attachment[] }) {
    const store = this.deps.store;
    const requestToken = Symbol("chat-request");
    this.activeRequestToken = requestToken;
    this.abortController = new AbortController();
    const conversation = store.getState().ensureConversation();
    const attachments = await this.prepareAttachments(params.attachments ?? []);
    const userMessage = createMessage({
      role: "user",
      content: params.content,
      attachments,
    });

    store.getState().appendMessage(conversation.id, userMessage);

    const assistantMessage = createMessage({
      role: "assistant",
      content: "",
      isStreaming: true,
    });
    store.getState().appendMessage(conversation.id, assistantMessage);
    store.getState().setGenerating(true);
    store.getState().setRequestStage("preparing_references");

    let finalContent = "";
    let searchResults: SearchResult[] = [];
    let pageSummaries: WebPageSummary[] = [];
    let notes: string[] = [];
    try {
      const state = store.getState();
      const currentConversation = state.conversations.find((item) => item.id === conversation.id)!;
      const requestMessages = currentConversation.messages.filter(
        (message) => message.id !== assistantMessage.id,
      );
      const preparedReferences = await this.prepareReferenceContext(
        params.content,
        state.settings.search.enabled,
        this.abortController.signal,
      );
      pageSummaries = preparedReferences.pageSummaries;
      searchResults = preparedReferences.search.results;
      notes = preparedReferences.notes;

      if (this.abortController.signal.aborted || this.activeRequestToken !== requestToken) {
        throw createAbortError();
      }

      const searchContext = buildSearchContext(searchResults);
      const webpageContext = pageSummaries.length
        ? `Webpage context:\n${pageSummaries
            .map((page, index) => `[W${index + 1}] ${page.title}\n${page.url}\n${page.markdown}`)
            .join("\n\n")}`
        : "";
      const systemMessages: Message[] = [
        createMessage({ role: "system", content: state.settings.systemPrompt }),
        ...(searchContext ? [createMessage({ role: "system", content: searchContext })] : []),
        ...(webpageContext ? [createMessage({ role: "system", content: webpageContext })] : []),
      ];
      const trimmedConversation = trimMessagesForContext(
        requestMessages,
        Math.max(1, state.settings.contextWindowSize - systemMessages.length),
      );
      const trimmed = systemMessages.concat(trimmedConversation);
      store.getState().setRequestStage("streaming");

      const result = await this.deps.chatApi.streamChat({
        config: resolveApiConfig(state.settings),
        messages: trimmed,
        signal: this.abortController.signal,
        temperature: state.settings.temperature,
        maxTokens: state.settings.maxTokens,
        onChunk: (chunk) => {
          if (this.activeRequestToken !== requestToken || this.abortController?.signal.aborted) {
            return;
          }

          finalContent += chunk;
          store.getState().updateStreamingMessage(conversation.id, assistantMessage.id, finalContent);
        },
      });

      const sources = this.buildSources(searchResults, pageSummaries);
      store
        .getState()
        .finalizeStreamingMessage(conversation.id, assistantMessage.id, result.content, undefined, notes, sources);
      store.getState().setRequestStage("completed");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown chat error.";
      const isAbort = isAbortError(error);
      const sources = this.buildSources(searchResults, pageSummaries);

      if (isAbort) {
        store.getState().setRequestStage("aborted");
        if (finalContent.trim()) {
          store
            .getState()
            .finalizeStreamingMessage(conversation.id, assistantMessage.id, finalContent, undefined, notes, sources);
        } else {
          store.getState().removeMessage(conversation.id, assistantMessage.id);
        }
      } else {
        store.getState().setRequestStage("failed");
        store
          .getState()
          .finalizeStreamingMessage(conversation.id, assistantMessage.id, finalContent, message, notes, sources);
      }
    } finally {
      if (this.activeRequestToken === requestToken) {
        this.activeRequestToken = null;
      }
      this.abortController = null;
      store.getState().setGenerating(false);
    }
  }

  stopGenerating() {
    this.activeRequestToken = null;
    this.abortController?.abort();
    this.deps.store.getState().setGenerating(false);
    this.deps.store.getState().setRequestStage("aborted");
  }

  private async maybeSearch(
    content: string,
    enabled: boolean,
    signal?: AbortSignal,
  ): Promise<SearchOutcome> {
    const query = content.replace(/https?:\/\/[^\s)]+/g, " ").replace(/\s+/g, " ").trim();

    if (!enabled) {
      return {
        status: "success",
        results: [],
        notices: [],
      };
    }

    if (!query) {
      return {
        status: "success",
        results: [],
        notices: [],
      };
    }

    return this.deps.searchApi.search(query, signal);
  }

  private async maybeReadWebpages(
    content: string,
    signal?: AbortSignal,
  ): Promise<{ pageSummaries: WebPageSummary[]; notices: string[] }> {
    const urls = extractUrlsFromText(content, 2);

    if (!urls.length) {
      return {
        pageSummaries: [],
        notices: [],
      };
    }

    const hasPlainText = content.replace(/https?:\/\/[^\s)]+/g, " ").trim().length > 0;
    const summaries = await Promise.all(
      urls.map(async (url) => {
        try {
          const summary = await this.deps.webpageService.summarize(url, signal);
          return { summary };
        } catch (error) {
          if (isAbortError(error)) {
            throw error;
          }

          return {
            warning: hasPlainText
              ? `I could not read ${url}, so I ignored that link and continued.`
              : `I could not read ${url}, so I continued without link context.`,
          };
        }
      }),
    );
    return {
      pageSummaries: summaries.flatMap((item) => (item.summary ? [item.summary] : [])),
      notices: Array.from(new Set(summaries.flatMap((item) => (item.warning ? [item.warning] : [])))),
    };
  }

  private async prepareReferenceContext(
    content: string,
    searchEnabled: boolean,
    signal?: AbortSignal,
  ): Promise<{
    search: SearchOutcome;
    pageSummaries: WebPageSummary[];
    notes: string[];
  }> {
    const controller = new AbortController();
    const unlink = linkAbortSignal(signal, controller);
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 10000);

    try {
      const [search, webpage] = await Promise.allSettled([
        this.maybeSearch(content, searchEnabled, controller.signal),
        this.maybeReadWebpages(content, controller.signal),
      ]);

      if (signal?.aborted) {
        throw createAbortError();
      }

      if (timedOut) {
        return {
          search:
            search.status === "fulfilled"
              ? search.value
              : {
                  status: "degraded",
                  results: [],
                  notices: [],
                },
          pageSummaries: webpage.status === "fulfilled" ? webpage.value.pageSummaries : [],
          notes: Array.from(
            new Set([
              ...(search.status === "fulfilled" ? search.value.notices : []),
              ...(webpage.status === "fulfilled" ? webpage.value.notices : []),
              "Network references took too long, so I continued with a normal model answer.",
            ]),
          ),
        };
      }

      if (search.status === "rejected") {
        throw search.reason;
      }

      if (webpage.status === "rejected") {
        throw webpage.reason;
      }

      return {
        search: search.value,
        pageSummaries: webpage.value.pageSummaries,
        notes: Array.from(new Set([...search.value.notices, ...webpage.value.notices])),
      };
    } catch (error) {
      if (signal?.aborted && isAbortError(error)) {
        throw error;
      }

      throw error;
    } finally {
      clearTimeout(timer);
      unlink();
    }
  }

  private buildSources(searchResults: SearchResult[], pageSummaries: Awaited<ReturnType<WebpageService["summarize"]>>[]): SourceReference[] {
    const searchSources = searchResultsToSources(searchResults);
    const webpageSources = pageSummaries.map((page, index) => ({
      id: `web-${index}`,
      label: `[W${index + 1}] ${page.title}`,
      url: page.url,
      snippet: page.markdown.slice(0, 180),
    }));

    return [...searchSources, ...webpageSources];
  }

  private async prepareAttachments(attachments: Attachment[]) {
    const prepared: Attachment[] = [];
    for (const attachment of attachments) {
      if (attachment.kind === "document" && !attachment.extractedText) {
        try {
          const result = await this.deps.ocrService.extractText(attachment.uri);
          prepared.push({ ...attachment, extractedText: result.text });
        } catch {
          prepared.push({
            ...attachment,
            extractedText: `Attachment fallback: ${attachment.name}`,
          });
        }
      } else {
        prepared.push(attachment);
      }
    }
    return prepared;
  }
}

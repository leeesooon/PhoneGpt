import { Attachment, Conversation, Message, SearchResult, SourceReference } from "../types/chat";

export function createId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createConversation(): Conversation {
  const now = new Date().toISOString();
  return {
    id: createId("conv"),
    title: "New chat",
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

export function createMessage(params: {
  role: Message["role"];
  content: string;
  attachments?: Attachment[];
  sources?: SourceReference[];
  isStreaming?: boolean;
  error?: string;
  notes?: string[];
}): Message {
  return {
    id: createId("msg"),
    role: params.role,
    content: params.content,
    createdAt: new Date().toISOString(),
    attachments: params.attachments,
    sources: params.sources,
    isStreaming: params.isStreaming,
    error: params.error,
    notes: params.notes,
  };
}

export function deriveConversationTitle(messages: Message[]): string {
  const firstUserMessage = messages.find((message) => message.role === "user");
  if (!firstUserMessage) {
    return "New chat";
  }

  return firstUserMessage.content.trim().slice(0, 32) || "New chat";
}

export function trimMessagesForContext(messages: Message[], size: number): Message[] {
  if (messages.length <= size) {
    return messages;
  }

  return messages.slice(-size);
}

export function searchResultsToSources(results: SearchResult[]): SourceReference[] {
  return results.map((result, index) => ({
    id: result.id,
    label: `[${index + 1}] ${result.title}`,
    url: result.url,
    snippet: result.snippet,
  }));
}

export function buildSearchContext(results: SearchResult[]): string {
  if (!results.length) {
    return "";
  }

  const rows = results.map(
    (result, index) => `[${index + 1}] ${result.title}\n${result.snippet}\n${result.url}`,
  );
  return `Search context:\n${rows.join("\n\n")}`;
}

export type Role = "system" | "user" | "assistant" | "tool";

export type RequestStage =
  | "idle"
  | "preparing_references"
  | "streaming"
  | "completed"
  | "aborted"
  | "failed";

export type AttachmentKind = "image" | "document";

export interface SourceReference {
  id: string;
  label: string;
  url?: string;
  snippet?: string;
}

export interface Attachment {
  id: string;
  kind: AttachmentKind;
  name: string;
  mimeType?: string;
  uri: string;
  dataUri?: string;
  extractedText?: string;
}

export interface Message {
  id: string;
  role: Role;
  content: string;
  createdAt: string;
  sources?: SourceReference[];
  attachments?: Attachment[];
  isStreaming?: boolean;
  error?: string;
  notes?: string[];
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: Message[];
  modelId?: string;
}

export interface ApiProvider {
  id: string;
  name: string;
  type: "openai-compatible" | "anthropic-compatible" | "custom";
  baseUrl: string;
  apiKey?: string;
  models: string[];
  enabled: boolean;
}

export interface ModelSelection {
  providerId: string;
  modelId: string;
}

export interface SearchSettings {
  enabled: boolean;
  provider: "none" | "local" | "remote";
}

export interface AppSettings {
  providers: ApiProvider[];
  activeModel: ModelSelection;
  multimodalEnabled: boolean;
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
  contextWindowSize: number;
  search: SearchSettings;
}

export interface ApiConfig {
  provider: ApiProvider;
  modelId: string;
  apiKey?: string;
  baseUrl: string;
}

export interface SearchResult {
  id: string;
  title: string;
  snippet: string;
  url: string;
}

export interface WebPageSummary {
  url: string;
  title: string;
  markdown: string;
}

export interface OcrResult {
  text: string;
  provider: string;
  confidence?: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  providers: [
    {
      id: "default-openai",
      name: "Default OpenAI",
      type: "openai-compatible",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "",
      models: ["gpt-4.1-mini", "gpt-4.1"],
      enabled: true,
    },
  ],
  activeModel: {
    providerId: "default-openai",
    modelId: "gpt-4.1-mini",
  },
  multimodalEnabled: true,
  systemPrompt: "You are a concise and helpful mobile AI assistant.",
  temperature: 0.7,
  maxTokens: 2048,
  contextWindowSize: 12,
  search: {
    enabled: false,
    provider: "none",
  },
};

export function resolveApiConfig(settings: AppSettings): ApiConfig {
  const provider = settings.providers.find(
    (item) => item.id === settings.activeModel.providerId,
  );

  if (!provider) {
    throw new Error("Active provider is missing.");
  }

  return {
    provider,
    modelId: settings.activeModel.modelId,
    apiKey: provider.apiKey,
    baseUrl: provider.baseUrl,
  };
}

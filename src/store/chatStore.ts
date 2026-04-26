import { createStore } from "zustand/vanilla";
import {
  AppSettings,
  Conversation,
  DEFAULT_SETTINGS,
  Message,
  RequestStage,
  SourceReference,
} from "../types/chat";
import { createConversation, deriveConversationTitle } from "../utils/conversation";

export interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  settings: AppSettings;
  isGenerating: boolean;
  requestStage: RequestStage;
  hydrationVersion: number;
}

export interface ChatActions {
  ensureConversation(): Conversation;
  createConversation(): Conversation;
  hydrate(snapshot: ChatSnapshot): void;
  setActiveConversation(id: string): void;
  renameConversation(id: string, title: string): void;
  deleteConversation(id: string): void;
  appendMessage(id: string, message: Message): void;
  removeMessage(id: string, messageId: string): void;
  updateStreamingMessage(id: string, messageId: string, content: string): void;
  finalizeStreamingMessage(
    id: string,
    messageId: string,
    content: string,
    error?: string,
    notes?: string[],
    sources?: SourceReference[],
  ): void;
  updateSettings(updater: (settings: AppSettings) => AppSettings): void;
  setGenerating(value: boolean): void;
  setRequestStage(value: RequestStage): void;
}

export type ChatStore = ReturnType<typeof createChatStore>;

export interface ChatSnapshot {
  conversations: Conversation[];
  activeConversationId: string | null;
  settings: AppSettings;
  hydrationVersion: number;
}

export function toChatSnapshot(state: ChatState): ChatSnapshot {
  return {
    conversations: state.conversations,
    activeConversationId: state.activeConversationId,
    settings: state.settings,
    hydrationVersion: state.hydrationVersion,
  };
}

export function createChatStore(initial?: Partial<ChatState>) {
  const seedConversation = createConversation();

  const mergeSettings = (settings: AppSettings): AppSettings => {
    const defaultProvider = DEFAULT_SETTINGS.providers[0];
    const providers = settings.providers.length ? settings.providers : DEFAULT_SETTINGS.providers;
    const mergedProviders = providers.map((provider) => {
      if (provider.id !== defaultProvider.id) {
        return provider;
      }

      return {
        ...provider,
        name: provider.name || defaultProvider.name,
        baseUrl: provider.baseUrl || defaultProvider.baseUrl,
        apiKey: provider.apiKey || defaultProvider.apiKey,
        models: provider.models.length ? provider.models : defaultProvider.models,
      };
    });

    return {
      ...DEFAULT_SETTINGS,
      ...settings,
      providers: mergedProviders,
      activeModel: settings.activeModel.providerId ? settings.activeModel : DEFAULT_SETTINGS.activeModel,
      search: { ...DEFAULT_SETTINGS.search, ...settings.search },
    };
  };

  return createStore<ChatState & ChatActions>()((set, get) => ({
    conversations: initial?.conversations ?? [seedConversation],
    activeConversationId: initial?.activeConversationId ?? seedConversation.id,
    settings: initial?.settings ? mergeSettings(initial.settings) : DEFAULT_SETTINGS,
    isGenerating: initial?.isGenerating ?? false,
    requestStage: initial?.requestStage ?? "idle",
    hydrationVersion: 1,
    ensureConversation() {
      const state = get();
      const active = state.conversations.find(
        (conversation) => conversation.id === state.activeConversationId,
      );
      if (active) {
        return active;
      }

      return get().createConversation();
    },
    hydrate(snapshot) {
      const conversations = snapshot.conversations.length
        ? snapshot.conversations
        : [createConversation()];
      const activeConversationId = conversations.some(
        (conversation) => conversation.id === snapshot.activeConversationId,
      )
        ? snapshot.activeConversationId
        : conversations[0].id;

      set((state) => ({
        ...state,
        conversations,
        activeConversationId,
        settings: mergeSettings(snapshot.settings),
        hydrationVersion: snapshot.hydrationVersion,
      }));
    },
    createConversation() {
      const conversation = createConversation();
      set((state) => ({
        conversations: [conversation, ...state.conversations],
        activeConversationId: conversation.id,
      }));
      return conversation;
    },
    setActiveConversation(id) {
      set({ activeConversationId: id });
    },
    renameConversation(id, title) {
      set((state) => ({
        conversations: state.conversations.map((conversation) =>
          conversation.id === id ? { ...conversation, title } : conversation,
        ),
      }));
    },
    deleteConversation(id) {
      set((state) => {
        const conversations = state.conversations.filter(
          (conversation) => conversation.id !== id,
        );
        const nextConversation = conversations[0] ?? createConversation();
        return {
          conversations: conversations.length ? conversations : [nextConversation],
          activeConversationId:
            state.activeConversationId === id
              ? nextConversation.id
              : state.activeConversationId,
        };
      });
    },
    appendMessage(id, message) {
      set((state) => ({
        conversations: state.conversations.map((conversation) => {
          if (conversation.id !== id) {
            return conversation;
          }
          const messages = [...conversation.messages, message];
          const title =
            conversation.title === "New chat" ? deriveConversationTitle(messages) : conversation.title;
          return {
            ...conversation,
            title,
            messages,
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    removeMessage(id, messageId) {
      set((state) => ({
        conversations: state.conversations.map((conversation) => {
          if (conversation.id !== id) {
            return conversation;
          }
          return {
            ...conversation,
            messages: conversation.messages.filter((message) => message.id !== messageId),
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    updateStreamingMessage(id, messageId, content) {
      set((state) => ({
        conversations: state.conversations.map((conversation) => {
          if (conversation.id !== id) {
            return conversation;
          }
          return {
            ...conversation,
            messages: conversation.messages.map((message) =>
              message.id === messageId ? { ...message, content } : message,
            ),
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    finalizeStreamingMessage(id, messageId, content, error, notes, sources) {
      set((state) => ({
        conversations: state.conversations.map((conversation) => {
          if (conversation.id !== id) {
            return conversation;
          }
          return {
            ...conversation,
            messages: conversation.messages.map((message) =>
              message.id === messageId
                ? {
                    ...message,
                    content,
                    isStreaming: false,
                    error,
                    notes,
                    sources,
                  }
                : message,
            ),
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    updateSettings(updater) {
      set((state) => ({ settings: updater(state.settings) }));
    },
    setGenerating(value) {
      set({ isGenerating: value });
    },
    setRequestStage(value) {
      set({ requestStage: value });
    },
  }));
}

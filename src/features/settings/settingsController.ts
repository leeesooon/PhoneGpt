import { ChatApi } from "../../services/chatApi";
import { ChatStore } from "../../store/chatStore";
import { ApiProvider, AppSettings } from "../../types/chat";

export class SettingsController {
  constructor(
    private readonly store: ChatStore,
    private readonly chatApi: ChatApi,
  ) {}

  upsertProvider(provider: ApiProvider) {
    this.store.getState().updateSettings((settings) => {
      const exists = settings.providers.some((item) => item.id === provider.id);
      return {
        ...settings,
        providers: exists
          ? settings.providers.map((item) => (item.id === provider.id ? provider : item))
          : [...settings.providers, provider],
      };
    });
  }

  removeProvider(providerId: string) {
    this.store.getState().updateSettings((settings) => {
      if (settings.providers.length <= 1) {
        return settings;
      }

      const providers = settings.providers.filter((item) => item.id !== providerId);
      const fallbackProvider = providers[0];

      return {
        ...settings,
        providers,
        activeModel:
          settings.activeModel.providerId === providerId && fallbackProvider
            ? {
                providerId: fallbackProvider.id,
                modelId: fallbackProvider.models[0] ?? "",
              }
            : settings.activeModel,
      };
    });
  }

  setActiveModel(providerId: string, modelId: string) {
    this.store.getState().updateSettings((settings) => ({
      ...settings,
      activeModel: {
        providerId,
        modelId,
      },
    }));
  }

  updateGeneralSettings(patch: Partial<Omit<AppSettings, "providers" | "activeModel" | "search">>) {
    this.store.getState().updateSettings((settings) => ({
      ...settings,
      ...patch,
    }));
  }

  updateSearchSettings(enabled: boolean) {
    this.store.getState().updateSettings((settings) => ({
      ...settings,
      search: {
        ...settings.search,
        enabled,
        provider: enabled ? "remote" : "none",
      },
    }));
  }

  async testProvider(providerId: string) {
    const settings = this.store.getState().settings;
    const provider = settings.providers.find((item) => item.id === providerId);
    if (!provider) {
      throw new Error("Provider not found.");
    }

    const modelId = provider.models[0];
    return this.chatApi.testConnection({
      provider,
      modelId,
      apiKey: provider.apiKey,
      baseUrl: provider.baseUrl,
    });
  }

  async testDraftProvider(provider: ApiProvider) {
    return this.chatApi.testConnection({
      provider,
      modelId: provider.models[0] ?? "",
      apiKey: provider.apiKey,
      baseUrl: provider.baseUrl,
    });
  }
}

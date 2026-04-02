import { SettingsController } from "../../src/features/settings/settingsController";
import { createMockChatApi } from "../../src/services/chatApi";
import { createChatStore } from "../../src/store/chatStore";

describe("phase 4 settings", () => {
  it("upserts and tests providers", async () => {
    const store = createChatStore();
    const controller = new SettingsController(store, createMockChatApi());

    controller.upsertProvider({
      id: "custom-provider",
      name: "Custom",
      type: "custom",
      baseUrl: "https://api.example.com/v1",
      apiKey: "secret",
      models: ["model-a"],
      enabled: true,
    });

    const result = await controller.testProvider("custom-provider");
    expect(result.ok).toBe(true);
    expect(store.getState().settings.providers.some((item) => item.id === "custom-provider")).toBe(true);
  });

  it("updates active model and falls back when provider is removed", () => {
    const store = createChatStore();
    const controller = new SettingsController(store, createMockChatApi());

    controller.upsertProvider({
      id: "custom-provider",
      name: "Custom",
      type: "custom",
      baseUrl: "https://api.example.com/v1",
      apiKey: "secret",
      models: ["model-a", "model-b"],
      enabled: true,
    });

    controller.setActiveModel("custom-provider", "model-b");
    expect(store.getState().settings.activeModel).toEqual({
      providerId: "custom-provider",
      modelId: "model-b",
    });

    controller.removeProvider("custom-provider");
    expect(store.getState().settings.activeModel.providerId).toBe("default-openai");
  });
});

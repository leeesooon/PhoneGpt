import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ModelSelectorSheet } from "../components/chat/ModelSelectorSheet";
import { ChatController } from "../features/chat/chatController";
import { SettingsController } from "../features/settings/settingsController";
import { createOpenAICompatibleChatApi } from "../services/chatApi";
import { createOcrService } from "../services/ocr";
import { createSearchApi } from "../services/searchApi";
import { createWebpageService } from "../services/webpage";
import { createDocumentAttachment, createImageAttachment } from "../services/files";
import {
  ChatSnapshot,
  createChatStore,
  toChatSnapshot,
} from "../store/chatStore";
import { useVanillaStore } from "../store/useVanillaStore";
import { colors } from "../theme/colors";
import { ChatScreen } from "../screens/ChatScreen";
import { ConversationListScreen } from "../screens/ConversationListScreen";
import { ProviderEditScreen } from "../screens/ProviderEditScreen";
import { SettingsScreen } from "../screens/SettingsScreen";

const STORAGE_KEY = "mobile-ai-chat::state";

export function AppShell() {
  const [store] = useState(() => createChatStore());
  const [hydrated, setHydrated] = useState(false);
  const [showConversations, setShowConversations] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showModelSelector, setShowModelSelector] = useState(false);
  const [editingProviderId, setEditingProviderId] = useState<string | null>(null);
  const [pendingAttachments, setPendingAttachments] = useState<import("../types/chat").Attachment[]>([]);

  const chatApi = useMemo(() => createOpenAICompatibleChatApi(), []);
  const chatController = useMemo(
    () =>
      new ChatController({
        store,
        chatApi,
        searchApi: createSearchApi(),
        ocrService: createOcrService(),
        webpageService: createWebpageService(),
      }),
    [chatApi, store],
  );
  const settingsController = useMemo(
    () => new SettingsController(store, chatApi),
    [chatApi, store],
  );

  const state = useVanillaStore(store, (current) => current);
  const editingProvider = state.settings.providers.find((item) => item.id === editingProviderId);

  useEffect(() => {
    let mounted = true;
    const hydrate = async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw && mounted) {
          const snapshot = JSON.parse(raw) as ChatSnapshot;
          store.getState().hydrate(snapshot);
        }
      } catch {
        // ignore invalid local state
      } finally {
        if (mounted) {
          setHydrated(true);
        }
      }
    };

    void hydrate();
    return () => {
      mounted = false;
    };
  }, [store]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    const unsubscribe = store.subscribe((nextState) => {
      void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(toChatSnapshot(nextState)));
    });

    return unsubscribe;
  }, [hydrated, store]);

  if (!hydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.accent} size="large" />
        <Text style={{ color: colors.textMuted, marginTop: 12, fontSize: 14 }}>
          Loading your chats...
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ChatScreen
        store={store}
        controller={chatController}
        onOpenConversations={() => setShowConversations(true)}
        onOpenSettings={() => setShowSettings(true)}
        onOpenModels={() => setShowModelSelector(true)}
        onToggleSearch={() => settingsController.updateSearchSettings(!state.settings.search.enabled)}
        onPickImage={async () => {
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 1,
            allowsMultipleSelection: true,
            base64: true,
          });

          if (result.canceled) {
            return;
          }

          const attachments = await Promise.all(
            result.assets.map((asset) =>
              createImageAttachment({
                uri: asset.uri,
                name: asset.fileName ?? "image.jpg",
                mimeType: asset.mimeType,
                base64: asset.base64 ?? undefined,
              }),
            ),
          );

          setPendingAttachments((current) => [...current, ...attachments]);
        }}
        onPickDocument={async () => {
          const result = await DocumentPicker.getDocumentAsync({
            multiple: true,
            copyToCacheDirectory: true,
            type: [
              "application/pdf",
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
              "application/msword",
              "text/markdown",
              "text/plain",
              "text/*",
              "application/json",
            ],
          });

          if (result.canceled) {
            return;
          }

          const attachments = await Promise.all(
            result.assets.map((asset) =>
              createDocumentAttachment({
                uri: asset.uri,
                name: asset.name,
                mimeType: asset.mimeType,
              }),
            ),
          );

          setPendingAttachments((current) => [...current, ...attachments]);
        }}
        pendingAttachments={pendingAttachments}
        onRemoveAttachment={(id) =>
          setPendingAttachments((current) => current.filter((attachment) => attachment.id !== id))
        }
        onClearAttachments={() => setPendingAttachments([])}
      />

      <Modal visible={showConversations} animationType="slide">
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <ConversationListScreen
            conversations={state.conversations}
            activeConversationId={state.activeConversationId}
            onClose={() => setShowConversations(false)}
            onSelect={(id) => {
              store.getState().setActiveConversation(id);
              setShowConversations(false);
            }}
            onCreate={() => {
              store.getState().createConversation();
              setShowConversations(false);
            }}
            onDelete={(id) => store.getState().deleteConversation(id)}
          />
        </SafeAreaView>
      </Modal>

      <Modal visible={showSettings} animationType="slide">
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <SettingsScreen
            settings={state.settings}
            onClose={() => setShowSettings(false)}
            onSelectModel={(providerId, modelId) => {
              settingsController.setActiveModel(providerId, modelId);
              setShowModelSelector(false);
            }}
            onChangeSystemPrompt={(systemPrompt) =>
              settingsController.updateGeneralSettings({ systemPrompt })
            }
            onChangeTemperature={(temperature) =>
              settingsController.updateGeneralSettings({ temperature })
            }
            onChangeMaxTokens={(maxTokens) =>
              settingsController.updateGeneralSettings({ maxTokens })
            }
            onChangeContextWindowSize={(contextWindowSize) =>
              settingsController.updateGeneralSettings({ contextWindowSize })
            }
            onToggleSearch={(enabled) => settingsController.updateSearchSettings(enabled)}
            onEditProvider={(providerId) => setEditingProviderId(providerId)}
            onAddProvider={() => setEditingProviderId("__new__")}
          />
        </SafeAreaView>
      </Modal>

      <Modal visible={showModelSelector} transparent animationType="fade">
        <Pressable
          onPress={() => setShowModelSelector(false)}
          style={{
            flex: 1,
            backgroundColor: "rgba(15, 15, 15, 0.24)",
            justifyContent: "flex-end",
          }}
        >
          <Pressable
            onPress={() => undefined}
            style={{
              backgroundColor: colors.surface,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              padding: 18,
              gap: 14,
            }}
          >
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: "800" }}>Choose model</Text>
            <ModelSelectorSheet
              settings={state.settings}
              activeModel={state.settings.activeModel}
              onSelect={(providerId, modelId) => {
                settingsController.setActiveModel(providerId, modelId);
                setShowModelSelector(false);
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={editingProviderId !== null} animationType="slide">
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <ProviderEditScreen
            provider={editingProviderId === "__new__" ? undefined : editingProvider}
            onClose={() => setEditingProviderId(null)}
            onSave={(provider) => {
              settingsController.upsertProvider(provider);
              if (state.settings.activeModel.providerId === editingProviderId || editingProviderId === "__new__") {
                settingsController.setActiveModel(provider.id, provider.models[0] ?? "");
              }
              setEditingProviderId(null);
            }}
            onDelete={
              editingProvider
                ? () => {
                    settingsController.removeProvider(editingProvider.id);
                    setEditingProviderId(null);
                  }
                : undefined
            }
            onTest={async (provider) => {
              return settingsController.testDraftProvider(provider);
            }}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

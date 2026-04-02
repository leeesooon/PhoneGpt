import React, { useEffect, useRef } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Composer } from "../components/chat/Composer";
import { MessageBubble } from "../components/chat/MessageBubble";
import { ChatController } from "../features/chat/chatController";
import { ChatStore } from "../store/chatStore";
import { useVanillaStore } from "../store/useVanillaStore";
import { colors } from "../theme/colors";

const starterPrompts = [
  "Plan my day in three focused blocks",
  "Summarize this topic in plain language",
  "Help me debug a React Native error",
  "Draft a professional reply for a client",
];

export function ChatScreen(props: {
  store: ChatStore;
  controller: ChatController;
  onOpenConversations: () => void;
  onOpenSettings: () => void;
  onOpenModels: () => void;
  onToggleSearch: () => void;
  onPickImage: () => void;
  onPickDocument: () => void;
  pendingAttachments?: import("../types/chat").Attachment[];
  onRemoveAttachment: (id: string) => void;
  onClearAttachments: () => void;
}) {
  const state = useVanillaStore(props.store, (current) => current);
  const scrollRef = useRef<ScrollView | null>(null);
  const activeConversation = state.conversations.find(
    (conversation) => conversation.id === state.activeConversationId,
  );
  const messages = activeConversation?.messages ?? [];
  const hasMessages = messages.length > 0;

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 60);
    return () => clearTimeout(timer);
  }, [messages.length, state.isGenerating]);

  const handleSend = (value: string) => {
    void props.controller.sendUserMessage({ content: value, attachments: props.pendingAttachments });
    props.onClearAttachments();
  };

  const handleStop = () => {
    props.controller.stopGenerating();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: 10,
          paddingBottom: 14,
          borderBottomWidth: 1,
          borderBottomColor: colors.overlay,
          backgroundColor: colors.background,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 14,
          }}
        >
          <Pressable onPress={props.onOpenConversations} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ color: colors.text, fontSize: 16, fontWeight: "800" }}>C</Text>
            </View>
            <View>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>ChatGPT</Text>
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                {hasMessages ? activeConversation?.title : "Ready when you are"}
              </Text>
            </View>
          </Pressable>

          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable
              onPress={props.onOpenSettings}
              style={{
                backgroundColor: colors.surface,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: colors.border,
                paddingHorizontal: 12,
                paddingVertical: 9,
              }}
            >
              <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "700" }}>Settings</Text>
            </Pressable>
          </View>
        </View>

      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 18, paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
      >
        {!hasMessages ? (
          <View style={{ paddingTop: 18, paddingBottom: 24 }}>
            <Text style={{ color: colors.text, fontSize: 32, fontWeight: "800", lineHeight: 38 }}>
              What can I help with?
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: 10 }}>
              Choose a model, manage providers, and chat with your own API settings.
            </Text>

            <View
              style={{
                marginTop: 20,
                backgroundColor: colors.surface,
                borderRadius: 28,
                borderWidth: 1,
                borderColor: colors.border,
                padding: 18,
              }}
            >
              <Text style={{ color: colors.text, fontSize: 14, fontWeight: "800" }}>Try one of these</Text>
              <View style={{ gap: 10, marginTop: 14 }}>
                {starterPrompts.map((prompt) => (
                  <Pressable
                    key={prompt}
                    onPress={() => handleSend(prompt)}
                    style={{
                      backgroundColor: colors.surfaceMuted,
                      borderRadius: 20,
                      borderWidth: 1,
                      borderColor: colors.border,
                      paddingHorizontal: 14,
                      paddingVertical: 14,
                    }}
                  >
                    <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600" }}>{prompt}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        ) : null}

        {messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            requestStage={
              message.id === messages[messages.length - 1]?.id && message.isStreaming
                ? state.requestStage
                : undefined
            }
          />
        ))}

      </ScrollView>

      <Composer
        disabled={state.isGenerating}
        attachments={props.pendingAttachments}
        activeModelLabel={state.settings.activeModel.modelId}
        onOpenModels={props.onOpenModels}
        webSearchEnabled={state.settings.search.enabled}
        onToggleSearch={props.onToggleSearch}
        onPickImage={props.onPickImage}
        onPickDocument={props.onPickDocument}
        onRemoveAttachment={props.onRemoveAttachment}
        onStop={handleStop}
        onSend={handleSend}
      />
    </View>
  );
}

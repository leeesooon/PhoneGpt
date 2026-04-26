import React, { useEffect, useRef, useState } from "react";
import { FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
  const listRef = useRef<FlatList<(typeof messages)[number]> | null>(null);
  const inputRef = useRef<TextInput | null>(null);
  const insets = useSafeAreaInsets();
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [composerHeight, setComposerHeight] = useState(120);
  const [draft, setDraft] = useState("");
  const isAndroid = Platform.OS === "android";
  const activeConversation = state.conversations.find(
    (conversation) => conversation.id === state.activeConversationId,
  );
  const messages = activeConversation?.messages ?? [];
  const hasMessages = messages.length > 0;

  useEffect(() => {
    const timer = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 60);
    return () => clearTimeout(timer);
  }, [messages.length, state.isGenerating]);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const handleKeyboardShow = (event: { endCoordinates?: { height?: number } }) => {
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
      setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 40);
    };

    const handleKeyboardHide = () => {
      setKeyboardHeight(0);
      setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 40);
    };

    const showSubscription = Keyboard.addListener(showEvent, handleKeyboardShow);
    const hideSubscription = Keyboard.addListener(hideEvent, handleKeyboardHide);

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const handleSend = (value: string) => {
    void props.controller.sendUserMessage({ content: value, attachments: props.pendingAttachments });
    setDraft("");
    props.onClearAttachments();
  };

  const handleStop = () => {
    props.controller.stopGenerating();
  };

  const handleFollowUp = (content: string) => {
    const trimmed = content.trim();
    if (!trimmed) {
      return;
    }

    const nextDraft = draft.trim()
      ? `${draft.trim()}\n\nAbout this:\n${trimmed}\n`
      : `About this:\n${trimmed}\n`;

    setDraft(nextDraft);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 40);
  };

  const composerOffset = isAndroid ? keyboardHeight : 0;
  const contentBottomInset = isAndroid ? composerHeight + 12 : 12;

  const renderStarter = () => (
    <View style={{ flex: 1, justifyContent: "flex-end", paddingHorizontal: 12, paddingTop: 10, paddingBottom: 6 }}>
      <View>
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "800", lineHeight: 22 }}>
          Quick start
        </Text>
        <Text style={{ color: colors.textMuted, fontSize: 13, lineHeight: 18, marginTop: 4 }}>
          Pick a prompt or start typing.
        </Text>

        <View
          style={{
            marginTop: 10,
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          {starterPrompts.map((prompt) => (
            <Pressable
              key={prompt}
              onPress={() => handleSend(prompt)}
              style={{
                width: "48.5%",
                minHeight: 56,
                backgroundColor: colors.surface,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: colors.border,
                paddingHorizontal: 12,
                paddingVertical: 10,
                justifyContent: "center",
              }}
            >
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: "700", lineHeight: 18 }}>{prompt}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      enabled={!isAndroid}
      behavior="padding"
      keyboardVerticalOffset={insets.top}
    >
      <View style={{ flex: 1, backgroundColor: colors.background, position: "relative" }}>
        <View
          style={{
            paddingHorizontal: 12,
            paddingTop: 6,
            paddingBottom: 8,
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
              marginBottom: 4,
            }}
          >
            <Pressable onPress={props.onOpenConversations} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ color: colors.text, fontSize: 15, fontWeight: "800" }}>C</Text>
              </View>
              <View>
                <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>ChatGPT</Text>
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                  {hasMessages ? activeConversation?.title : "Ready when you are"}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={props.onOpenSettings}
              style={{
                backgroundColor: colors.surface,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.border,
                paddingHorizontal: 11,
                paddingVertical: 8,
              }}
            >
              <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "700" }}>Settings</Text>
            </Pressable>
          </View>
        </View>

        {hasMessages ? (
          <FlatList
            ref={listRef}
            style={{ flex: 1 }}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <MessageBubble
                message={item}
                requestStage={item.id === messages[messages.length - 1]?.id && item.isStreaming ? state.requestStage : undefined}
                onFollowUp={handleFollowUp}
              />
            )}
            contentContainerStyle={{ flexGrow: 1, justifyContent: "flex-end", paddingHorizontal: 12, paddingTop: 10, paddingBottom: contentBottomInset }}
            showsVerticalScrollIndicator={false}
            keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => {
              listRef.current?.scrollToEnd({ animated: true });
            }}
            onLayout={() => {
              listRef.current?.scrollToEnd({ animated: false });
            }}
          />
        ) : (
          <View style={{ paddingBottom: contentBottomInset, flex: 1 }}>{renderStarter()}</View>
        )}

        <View
          onLayout={(event) => setComposerHeight(event.nativeEvent.layout.height)}
          style={{
            position: isAndroid ? "absolute" : "relative",
            left: 0,
            right: 0,
            bottom: composerOffset,
          }}
        >
          <Composer
            disabled={state.isGenerating}
            attachments={props.pendingAttachments}
            activeModelLabel={state.settings.activeModel.modelId}
            bottomInset={Platform.OS === "ios" ? Math.max(insets.bottom, 8) : 8}
            value={draft}
            inputRef={inputRef}
            onOpenModels={props.onOpenModels}
            webSearchEnabled={state.settings.search.enabled}
            onToggleSearch={props.onToggleSearch}
            onPickImage={props.onPickImage}
            onPickDocument={props.onPickDocument}
            onRemoveAttachment={props.onRemoveAttachment}
            onChangeText={setDraft}
            onStop={handleStop}
            onSend={handleSend}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

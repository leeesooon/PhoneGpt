import React from "react";
import { Pressable, Text, View } from "react-native";
import Markdown from "react-native-markdown-display";
import { createClipboardAdapter } from "../../adapters/clipboard";
import { createExternalLinksAdapter } from "../../adapters/externalLinks";
import { Message, RequestStage } from "../../types/chat";
import { colors } from "../../theme/colors";
import { formatTimestamp } from "../../utils/format";
import { AttachmentPreview } from "./AttachmentPreview";
import { SourcesPanel } from "./SourcesPanel";

export function MessageBubble(props: {
  message: Message;
  requestStage?: RequestStage;
  onFollowUp?: (content: string) => void;
}) {
  const { message } = props;
  const isUser = message.role === "user";
  const clipboard = createClipboardAdapter();
  const links = createExternalLinksAdapter();
  const label = isUser ? "You" : "ChatGPT";
  const firstSourceUrl = message.sources?.[0]?.url;
  const hasError = !isUser && !!message.error;
  const isPreparingReferences = !isUser && message.isStreaming && props.requestStage === "preparing_references";
  const assistantDisplayText = hasError
    ? `Request failed: ${message.error}`
    : message.content || (isPreparingReferences ? "Gathering links and web results..." : message.isStreaming ? "Thinking..." : "No response received.");
  const markdownStyles = {
    body: {
      color: isUser ? "#ffffff" : colors.text,
      fontSize: 15,
      lineHeight: 24,
    },
    paragraph: {
      marginTop: 0,
      marginBottom: 10,
      color: isUser ? "#ffffff" : colors.text,
      fontSize: 15,
      lineHeight: 22,
    },
    strong: {
      color: isUser ? "#ffffff" : colors.text,
      fontWeight: "800",
    },
    em: {
      color: isUser ? "#f2f2f2" : colors.textMuted,
    },
    heading1: {
      color: isUser ? "#ffffff" : colors.text,
      fontSize: 22,
      lineHeight: 30,
      fontWeight: "800",
      marginBottom: 12,
    },
    heading2: {
      color: isUser ? "#ffffff" : colors.text,
      fontSize: 19,
      lineHeight: 28,
      fontWeight: "800",
      marginBottom: 10,
    },
    bullet_list: {
      marginBottom: 12,
    },
    ordered_list: {
      marginBottom: 12,
    },
    list_item: {
      color: isUser ? "#ffffff" : colors.text,
      marginBottom: 6,
    },
    hr: {
      backgroundColor: isUser ? "rgba(255,255,255,0.2)" : colors.border,
      marginVertical: 12,
    },
    code_inline: {
      backgroundColor: isUser ? "rgba(255,255,255,0.12)" : colors.surfaceMuted,
      color: isUser ? "#ffffff" : colors.accentDark,
      borderRadius: 8,
      paddingHorizontal: 6,
      paddingVertical: 2,
      fontSize: 13,
    },
    fence: {
      backgroundColor: isUser ? "rgba(255,255,255,0.08)" : colors.surfaceMuted,
      color: isUser ? "#ffffff" : colors.text,
      borderRadius: 14,
      padding: 12,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: isUser ? "rgba(255,255,255,0.1)" : colors.border,
      fontSize: 13,
      lineHeight: 20,
    },
    table: {
      borderWidth: 1,
      borderColor: isUser ? "rgba(255,255,255,0.16)" : colors.borderStrong,
      borderRadius: 12,
      overflow: "hidden",
      marginBottom: 12,
    },
    thead: {
      backgroundColor: isUser ? "rgba(255,255,255,0.08)" : colors.surfaceMuted,
    },
    th: {
      padding: 8,
      color: isUser ? "#ffffff" : colors.text,
      fontWeight: "800",
      borderRightWidth: 1,
      borderColor: isUser ? "rgba(255,255,255,0.12)" : colors.border,
    },
    td: {
      padding: 8,
      color: isUser ? "#ffffff" : colors.text,
      borderTopWidth: 1,
      borderRightWidth: 1,
      borderColor: isUser ? "rgba(255,255,255,0.12)" : colors.border,
    },
    link: {
      color: isUser ? "#d8fff2" : colors.accentDark,
      textDecorationLine: "underline",
    },
  } as const;
  const markdownRules = {
    text: (node: any, _children: unknown, _parent: unknown, styles: { text: object }, inheritedStyles = {}) => (
      <Text key={node.key} selectable style={[inheritedStyles, styles.text]}>
        {node.content}
      </Text>
    ),
    strong: (node: any, children: React.ReactNode, _parent: unknown, styles: { strong: object }) => (
      <Text key={node.key} selectable style={styles.strong}>
        {children}
      </Text>
    ),
    em: (node: any, children: React.ReactNode, _parent: unknown, styles: { em: object }) => (
      <Text key={node.key} selectable style={styles.em}>
        {children}
      </Text>
    ),
    code_inline: (node: any, _children: unknown, _parent: unknown, styles: { code_inline: object }, inheritedStyles = {}) => (
      <Text key={node.key} selectable style={[inheritedStyles, styles.code_inline]}>
        {node.content}
      </Text>
    ),
    code_block: (node: any, _children: unknown, _parent: unknown, styles: { code_block: object }, inheritedStyles = {}) => (
      <Text key={node.key} selectable style={[inheritedStyles, styles.code_block]}>
        {node.content}
      </Text>
    ),
    fence: (node: any, _children: unknown, _parent: unknown, styles: { fence: object }, inheritedStyles = {}) => (
      <Text key={node.key} selectable style={[inheritedStyles, styles.fence]}>
        {node.content}
      </Text>
    ),
    link: (node: any, children: React.ReactNode, _parent: unknown, styles: { link: object }) => (
      <Text
        key={node.key}
        selectable
        style={styles.link}
        onPress={() => {
          void links.open(node.attributes.href);
        }}
      >
        {children}
      </Text>
    ),
    hardbreak: (node: any, _children: unknown, _parent: unknown, styles: { hardbreak: object }) => (
      <Text key={node.key} selectable style={styles.hardbreak}>{"\n"}</Text>
    ),
    softbreak: (node: any, _children: unknown, _parent: unknown, styles: { softbreak: object }) => (
      <Text key={node.key} selectable style={styles.softbreak}>{"\n"}</Text>
    ),
  };

  return (
    <View
      style={{
        marginBottom: 14,
        flexDirection: isUser ? "row-reverse" : "row",
        alignItems: "flex-start",
        gap: 8,
      }}
    >
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: isUser ? colors.userBubble : colors.accent,
          alignItems: "center",
          justifyContent: "center",
          marginTop: 3,
        }}
      >
        <Text style={{ color: "#ffffff", fontSize: 12, fontWeight: "800" }}>
          {isUser ? "Y" : "AI"}
        </Text>
      </View>

      <View style={{ flex: 1, alignItems: isUser ? "flex-end" : "flex-start" }}>
        <Text
          style={{
            color: colors.textSoft,
            fontSize: 12,
            fontWeight: "700",
            marginBottom: 4,
          }}
        >
          {label}
        </Text>

        <View
          style={{
            maxWidth: "92%",
            minWidth: isUser ? undefined : "88%",
            alignSelf: isUser ? "flex-end" : "stretch",
            backgroundColor: isUser ? colors.userBubble : colors.assistantBubble,
            borderRadius: 20,
            borderTopRightRadius: isUser ? 8 : 24,
            borderTopLeftRadius: isUser ? 24 : 8,
            paddingHorizontal: 14,
            paddingVertical: 12,
            borderWidth: isUser ? 0 : 1,
            borderColor: colors.border,
            shadowColor: "#000000",
            shadowOpacity: isUser ? 0.08 : 0.04,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 6 },
            elevation: isUser ? 2 : 1,
          }}
        >
          {isUser ? (
            <Text
              selectable
              style={{
                color: "#ffffff",
                fontSize: 15,
                lineHeight: 22,
              }}
            >
              {message.content || "Thinking..."}
            </Text>
          ) : (
            <Markdown
              rules={markdownRules}
              style={markdownStyles}
              onLinkPress={(url) => {
                void links.open(url);
                return false;
              }}
            >
              {assistantDisplayText}
            </Markdown>
          )}

          {hasError ? (
            <View
              style={{
                marginTop: 10,
                borderRadius: 14,
                backgroundColor: colors.accentSoft,
                borderWidth: 1,
                borderColor: colors.border,
                paddingHorizontal: 12,
                paddingVertical: 10,
              }}
            >
              <Text style={{ color: colors.danger, fontSize: 12, fontWeight: "700" }}>Check Settings</Text>
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4, lineHeight: 18 }}>
                Verify your provider `Base URL`, `API key`, and selected `model`, then try again.
              </Text>
            </View>
          ) : null}

          {!hasError && message.notes?.length ? (
            <View
              style={{
                marginTop: 10,
                borderRadius: 14,
                backgroundColor: colors.surfaceMuted,
                borderWidth: 1,
                borderColor: colors.border,
                paddingHorizontal: 12,
                paddingVertical: 10,
                gap: 6,
              }}
            >
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: "800" }}>Reference notes</Text>
              {message.notes.map((note) => (
                <Text key={note} style={{ color: colors.textMuted, fontSize: 12, lineHeight: 18 }}>
                  {note}
                </Text>
              ))}
            </View>
          ) : null}

          {message.attachments?.length
            ? message.attachments.map((attachment) => (
                <View key={attachment.id} style={{ marginTop: 10 }}>
                  <AttachmentPreview attachment={attachment} />
                </View>
              ))
            : null}

          {message.sources?.length ? <SourcesPanel sources={message.sources} /> : null}

          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: 12,
            }}
          >
            <Text style={{ color: isUser ? "#cfcfc9" : colors.textSoft, fontSize: 11 }}>
              {formatTimestamp(message.createdAt)}
            </Text>
            <View style={{ flexDirection: "row", gap: 14 }}>
              <Pressable onPress={() => clipboard.setString(message.content)}>
                <Text style={{ color: isUser ? "#cfcfc9" : colors.accentDark, fontSize: 12, fontWeight: "700" }}>
                  Copy
                </Text>
              </Pressable>
              {message.content ? (
                <Pressable onPress={() => props.onFollowUp?.(message.content)}>
                  <Text style={{ color: isUser ? "#cfcfc9" : colors.accentDark, fontSize: 12, fontWeight: "700" }}>
                    Ask
                  </Text>
                </Pressable>
              ) : null}
              {firstSourceUrl ? (
                <Pressable onPress={() => links.open(firstSourceUrl)}>
                  <Text
                    style={{ color: isUser ? "#cfcfc9" : colors.accentDark, fontSize: 12, fontWeight: "700" }}
                  >
                    Source
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

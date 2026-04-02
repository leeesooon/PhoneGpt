import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { colors } from "../theme/colors";
import { Conversation } from "../types/chat";
import { truncate } from "../utils/format";

export function ConversationListScreen(props: {
  conversations: Conversation[];
  activeConversationId: string | null;
  onClose: () => void;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
}) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{
          paddingHorizontal: 18,
          paddingVertical: 16,
          borderBottomWidth: 1,
          borderBottomColor: colors.overlay,
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Text style={{ color: colors.text, fontSize: 24, fontWeight: "800" }}>Chats</Text>
        <Pressable onPress={props.onClose}>
          <Text style={{ color: colors.accentDark, fontSize: 14, fontWeight: "700" }}>Done</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Pressable
          onPress={props.onCreate}
          style={{
            padding: 16,
            borderRadius: 22,
            backgroundColor: colors.accent,
          }}
        >
          <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15 }}>New chat</Text>
        </Pressable>

        {props.conversations.map((conversation) => {
          const isActive = props.activeConversationId === conversation.id;
          return (
            <Pressable
              key={conversation.id}
              onPress={() => props.onSelect(conversation.id)}
              style={{
                padding: 16,
                borderRadius: 22,
                borderWidth: 1,
                borderColor: isActive ? colors.accent : colors.border,
                backgroundColor: isActive ? colors.accentSoft : colors.surface,
                gap: 8,
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15 }}>
                  {conversation.title}
                </Text>
                <Pressable onPress={() => props.onDelete(conversation.id)}>
                  <Text style={{ color: colors.danger, fontSize: 12, fontWeight: "700" }}>Delete</Text>
                </Pressable>
              </View>
              <Text style={{ color: colors.textMuted, fontSize: 13, lineHeight: 18 }} numberOfLines={2}>
                {truncate(conversation.messages[conversation.messages.length - 1]?.content ?? "No messages yet", 100)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

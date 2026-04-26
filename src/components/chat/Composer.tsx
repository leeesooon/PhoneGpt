import React from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Attachment } from "../../types/chat";
import { colors } from "../../theme/colors";
import { AttachmentPreview } from "./AttachmentPreview";

export function Composer(props: {
  disabled?: boolean;
  attachments?: Attachment[];
  activeModelLabel: string;
  bottomInset?: number;
  value: string;
  inputRef?: React.RefObject<TextInput | null>;
  webSearchEnabled: boolean;
  onOpenModels: () => void;
  onToggleSearch: () => void;
  onPickImage: () => void;
  onPickDocument: () => void;
  onRemoveAttachment: (id: string) => void;
  onChangeText: (value: string) => void;
  onStop: () => void;
  onSend: (value: string) => void;
}) {
  const canSend = !!props.value.trim() || !!props.attachments?.length;

  return (
    <View
      style={{
        paddingHorizontal: 10,
        paddingTop: 6,
        paddingBottom: Math.max(props.bottomInset ?? 0, 8),
        backgroundColor: colors.background,
      }}
    >
      <View
        style={{
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 24,
          backgroundColor: colors.surface,
          paddingHorizontal: 12,
          paddingTop: 10,
          paddingBottom: 10,
          shadowColor: "#000000",
          shadowOpacity: 0.05,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
          elevation: 2,
        }}
      >
        {props.attachments?.map((attachment) => (
          <View key={attachment.id} style={{ marginBottom: 8, gap: 6 }}>
            <AttachmentPreview attachment={attachment} />
            <Pressable onPress={() => props.onRemoveAttachment(attachment.id)}>
              <Text style={{ color: colors.danger, fontSize: 12, fontWeight: "700" }}>Remove</Text>
            </Pressable>
          </View>
        ))}

        <TextInput
          ref={props.inputRef}
          value={props.value}
          onChangeText={props.onChangeText}
          placeholder="Message ChatGPT"
          placeholderTextColor={colors.textSoft}
          multiline
          editable={!props.disabled}
          textAlignVertical="top"
          scrollEnabled
          style={{
            minHeight: 44,
            maxHeight: 120,
            color: colors.text,
            fontSize: 15,
            lineHeight: 22,
            paddingTop: 0,
            paddingBottom: 0,
          }}
        />

        <View
          style={{
            marginTop: 8,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: colors.chip,
                opacity: props.disabled ? 0.6 : 1,
              }}
              disabled={props.disabled}
              onPress={props.onPickDocument}
            >
              <Ionicons name="document-text-outline" size={18} color={colors.textMuted} />
            </Pressable>
            <Pressable
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: colors.chip,
                opacity: props.disabled ? 0.6 : 1,
              }}
              disabled={props.disabled}
              onPress={props.onPickImage}
            >
              <Ionicons name="image-outline" size={18} color={colors.textMuted} />
            </Pressable>
            <Pressable
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: props.webSearchEnabled ? colors.accentSoft : colors.chip,
                borderWidth: props.webSearchEnabled ? 1 : 0,
                borderColor: props.webSearchEnabled ? colors.accent : "transparent",
              }}
              onPress={props.onToggleSearch}
            >
              <Ionicons
                name={props.webSearchEnabled ? "globe" : "globe-outline"}
                size={18}
                color={props.webSearchEnabled ? colors.accentDark : colors.textMuted}
              />
            </Pressable>
            <Pressable
              style={{
                borderRadius: 14,
                backgroundColor: colors.accentSoft,
                paddingHorizontal: 9,
                paddingVertical: 7,
              }}
              onPress={props.onOpenModels}
            >
              <Text style={{ color: colors.accentDark, fontSize: 12, fontWeight: "700" }}>
                {props.activeModelLabel}
              </Text>
            </Pressable>
          </View>

          <Pressable
            disabled={!props.disabled && !canSend}
            onPress={() => {
              if (props.disabled) {
                props.onStop();
                return;
              }

              props.onSend(props.value.trim());
              props.onChangeText("");
            }}
            style={{
              width: 42,
              height: 42,
              borderRadius: 21,
              backgroundColor: props.disabled ? colors.userBubble : canSend ? colors.accent : colors.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons
              name={props.disabled ? "stop" : canSend ? "arrow-up" : "remove"}
              size={18}
              color="#ffffff"
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

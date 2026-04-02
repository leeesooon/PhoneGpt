import React from "react";
import { Text, View } from "react-native";
import { Attachment } from "../../types/chat";
import { colors } from "../../theme/colors";

export function AttachmentPreview({ attachment }: { attachment: Attachment }) {
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 16,
        paddingHorizontal: 12,
        paddingVertical: 10,
        backgroundColor: colors.surfaceMuted,
      }}
    >
      <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>{attachment.name}</Text>
      <Text style={{ color: colors.textSoft, fontSize: 12, marginTop: 2 }}>
        {attachment.kind === "image" ? "Image attachment" : "Document attachment"}
      </Text>
    </View>
  );
}

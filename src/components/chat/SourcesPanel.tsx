import React from "react";
import { Text, View } from "react-native";
import { SourceReference } from "../../types/chat";
import { colors } from "../../theme/colors";

export function SourcesPanel({ sources }: { sources: SourceReference[] }) {
  return (
    <View style={{ gap: 8, marginTop: 10 }}>
      {sources.map((source) => (
        <View
          key={source.id}
          style={{
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 16,
            paddingHorizontal: 12,
            paddingVertical: 10,
            backgroundColor: colors.surfaceMuted,
          }}
        >
          <Text style={{ color: colors.text, fontSize: 12, fontWeight: "700" }}>{source.label}</Text>
          {source.snippet ? (
            <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 4 }}>
              {source.snippet}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

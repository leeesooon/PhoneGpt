import React from "react";
import { Pressable, Text, View } from "react-native";
import { AppSettings, ModelSelection } from "../../types/chat";
import { colors } from "../../theme/colors";

export function ModelSelectorSheet(props: {
  settings: AppSettings;
  activeModel?: ModelSelection;
  onSelect: (providerId: string, modelId: string) => void;
}) {
  return (
    <View style={{ gap: 8 }}>
      {props.settings.providers.filter((provider) => provider.enabled).map((provider) =>
        provider.models.map((model) => {
          const isActive =
            props.activeModel?.providerId === provider.id && props.activeModel?.modelId === model;

          return (
            <Pressable
              key={`${provider.id}:${model}`}
              onPress={() => props.onSelect(provider.id, model)}
              style={{
                borderWidth: 1,
                borderColor: isActive ? colors.accent : colors.border,
                borderRadius: 18,
                padding: 14,
                backgroundColor: isActive ? colors.accentSoft : colors.surfaceMuted,
              }}
            >
              <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15 }}>{model}</Text>
              <Text style={{ color: colors.textMuted, marginTop: 4 }}>{provider.name}</Text>
            </Pressable>
          );
        }),
      )}
    </View>
  );
}

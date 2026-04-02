import React from "react";
import { Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { colors } from "../theme/colors";
import { AppSettings } from "../types/chat";

function Section(props: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 16,
        gap: 12,
      }}
    >
      <View style={{ gap: 4 }}>
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "800" }}>{props.title}</Text>
        {props.subtitle ? <Text style={{ color: colors.textMuted, fontSize: 13 }}>{props.subtitle}</Text> : null}
      </View>
      {props.children}
    </View>
  );
}

export function SettingsScreen(props: {
  settings: AppSettings;
  onClose: () => void;
  onSelectModel: (providerId: string, modelId: string) => void;
  onChangeSystemPrompt: (value: string) => void;
  onChangeTemperature: (value: number) => void;
  onChangeMaxTokens: (value: number) => void;
  onChangeContextWindowSize: (value: number) => void;
  onToggleSearch: (value: boolean) => void;
  onEditProvider: (providerId: string) => void;
  onAddProvider: () => void;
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
        <Text style={{ color: colors.text, fontSize: 24, fontWeight: "800" }}>Settings</Text>
        <Pressable onPress={props.onClose}>
          <Text style={{ color: colors.accentDark, fontSize: 14, fontWeight: "700" }}>Done</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
        <Section title="Current model" subtitle="Switch your active provider and model quickly.">
          {props.settings.providers.filter((provider) => provider.enabled).map((provider) => (
            <View key={provider.id} style={{ gap: 8 }}>
              <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "700" }}>{provider.name}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {provider.models.map((model) => {
                  const isActive =
                    props.settings.activeModel.providerId === provider.id &&
                    props.settings.activeModel.modelId === model;
                  return (
                    <Pressable
                      key={`${provider.id}-${model}`}
                      onPress={() => props.onSelectModel(provider.id, model)}
                      style={{
                        borderRadius: 18,
                        paddingHorizontal: 12,
                        paddingVertical: 9,
                        backgroundColor: isActive ? colors.accentSoft : colors.surfaceMuted,
                        borderWidth: 1,
                        borderColor: isActive ? colors.accent : colors.border,
                      }}
                    >
                      <Text style={{ color: isActive ? colors.accentDark : colors.text, fontWeight: "700" }}>{model}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </Section>

        <Section title="Providers" subtitle="Manage OpenAI-compatible endpoints and API keys.">
          {props.settings.providers.map((provider) => (
            <Pressable
              key={provider.id}
              onPress={() => props.onEditProvider(provider.id)}
              style={{
                borderRadius: 18,
                backgroundColor: colors.surfaceMuted,
                borderWidth: 1,
                borderColor: colors.border,
                padding: 14,
                gap: 4,
              }}
            >
              <Text style={{ color: colors.text, fontWeight: "800" }}>{provider.name}</Text>
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>{provider.baseUrl}</Text>
            </Pressable>
          ))}
          <Pressable
            onPress={props.onAddProvider}
            style={{
              borderRadius: 18,
              backgroundColor: colors.accent,
              padding: 14,
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#fff", fontWeight: "800" }}>Add provider</Text>
          </Pressable>
        </Section>

        <Section title="Behavior" subtitle="Tune generation and context behavior.">
          <View style={{ gap: 8 }}>
            <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "700" }}>System prompt</Text>
            <TextInput
              value={props.settings.systemPrompt}
              onChangeText={props.onChangeSystemPrompt}
              multiline
              style={{
                minHeight: 96,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 18,
                backgroundColor: colors.surfaceMuted,
                padding: 12,
                color: colors.text,
              }}
            />
          </View>

          <View style={{ gap: 8 }}>
            <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "700" }}>
              Temperature ({props.settings.temperature.toFixed(1)})
            </Text>
            <TextInput
              value={String(props.settings.temperature)}
              keyboardType="decimal-pad"
              onChangeText={(value) => props.onChangeTemperature(Number(value) || 0)}
              style={{
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 16,
                backgroundColor: colors.surfaceMuted,
                padding: 12,
                color: colors.text,
              }}
            />
          </View>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1, gap: 8 }}>
              <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "700" }}>Max tokens</Text>
              <TextInput
                value={String(props.settings.maxTokens)}
                keyboardType="number-pad"
                onChangeText={(value) => props.onChangeMaxTokens(Number(value) || 0)}
                style={{
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 16,
                  backgroundColor: colors.surfaceMuted,
                  padding: 12,
                  color: colors.text,
                }}
              />
            </View>

            <View style={{ flex: 1, gap: 8 }}>
              <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "700" }}>Context window</Text>
              <TextInput
                value={String(props.settings.contextWindowSize)}
                keyboardType="number-pad"
                onChangeText={(value) => props.onChangeContextWindowSize(Number(value) || 0)}
                style={{
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 16,
                  backgroundColor: colors.surfaceMuted,
                  padding: 12,
                  color: colors.text,
                }}
              />
            </View>
          </View>
        </Section>

        <Section title="Tools" subtitle="Link reading and web search are handled separately.">
          <View
            style={{
              borderRadius: 18,
              backgroundColor: colors.surfaceMuted,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 14,
            }}
          >
            <Text style={{ color: colors.text, fontWeight: "700" }}>Read pasted links</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4, lineHeight: 18 }}>
              Links you paste into a message are read directly when possible. This does not need a separate search API.
            </Text>
          </View>

          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ color: colors.text, fontWeight: "700" }}>Network search</Text>
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
                Find extra web results for keyword queries. If search is slow or unavailable, the app falls back to a normal model answer.
              </Text>
            </View>
            <Switch
              value={props.settings.search.enabled}
              onValueChange={props.onToggleSearch}
              trackColor={{ false: colors.borderStrong, true: colors.accent }}
            />
          </View>
        </Section>
      </ScrollView>
    </View>
  );
}

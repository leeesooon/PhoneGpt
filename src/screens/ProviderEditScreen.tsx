import React, { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { colors } from "../theme/colors";
import { ApiProvider } from "../types/chat";
import { createId } from "../utils/conversation";

function splitModels(input: string): string[] {
  return input
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function ProviderEditScreen(props: {
  provider?: ApiProvider;
  onClose: () => void;
  onSave: (provider: ApiProvider) => void;
  onDelete?: () => void;
  onTest: (provider: ApiProvider) => Promise<{ ok: true; models: string[] }>;
}) {
  const initial = useMemo<ApiProvider>(
    () =>
      props.provider ?? {
        id: createId("provider"),
        name: "My provider",
        type: "openai-compatible",
        baseUrl: "https://api.openai.com/v1",
        apiKey: "",
        models: ["gpt-4.1-mini"],
        enabled: true,
      },
    [props.provider],
  );

  const [draft, setDraft] = useState<ApiProvider>(initial);
  const [modelsText, setModelsText] = useState(initial.models.join(", "));
  const [testing, setTesting] = useState(false);

  const patch = (value: Partial<ApiProvider>) => setDraft((current) => ({ ...current, ...value }));

  const normalizedDraft = {
    ...draft,
    models: splitModels(modelsText),
  };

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
        <Pressable onPress={props.onClose}>
          <Text style={{ color: colors.textMuted, fontSize: 14, fontWeight: "700" }}>Back</Text>
        </Pressable>
        <Text style={{ color: colors.text, fontSize: 20, fontWeight: "800" }}>
          {props.provider ? "Edit provider" : "New provider"}
        </Text>
        <Pressable onPress={() => props.onSave(normalizedDraft)}>
          <Text style={{ color: colors.accentDark, fontSize: 14, fontWeight: "700" }}>Save</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
        {[
          ["Provider name", draft.name, (value: string) => patch({ name: value })],
          ["Base URL", draft.baseUrl, (value: string) => patch({ baseUrl: value })],
          ["API key", draft.apiKey ?? "", (value: string) => patch({ apiKey: value })],
        ].map(([label, value, onChange]) => {
          const labelText = String(label);

          return (
          <View key={labelText} style={{ gap: 8 }}>
            <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "700" }}>{labelText}</Text>
            <TextInput
              value={String(value)}
              onChangeText={onChange as (value: string) => void}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry={labelText === "API key"}
              placeholder={
                labelText === "Base URL"
                  ? "https://api.openai.com/v1"
                  : labelText === "API key"
                    ? "sk-..."
                    : undefined
              }
              style={{
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 18,
                backgroundColor: colors.surface,
                padding: 14,
                color: colors.text,
              }}
            />
            {labelText === "Base URL" ? (
              <Text style={{ color: colors.textSoft, fontSize: 11, lineHeight: 16 }}>
                Use a full HTTPS URL. Mobile apps often cannot reach plain HTTP endpoints.
              </Text>
            ) : null}
          </View>
          );
        })}

        <View style={{ gap: 8 }}>
          <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "700" }}>Models</Text>
          <TextInput
            value={modelsText}
            onChangeText={setModelsText}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="gpt-4.1-mini, gpt-4.1"
            style={{
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 18,
              backgroundColor: colors.surface,
              padding: 14,
              color: colors.text,
            }}
          />
        </View>

        <Pressable
          disabled={testing}
          onPress={async () => {
            try {
              setTesting(true);
              const result = await props.onTest(normalizedDraft);
              setModelsText(result.models.join(", "));
              patch({ models: result.models });
              Alert.alert("Connection succeeded", `Found ${result.models.length} model(s).`);
            } catch (error) {
              const message = error instanceof Error ? error.message : "Connection failed.";
              Alert.alert("Connection failed", message);
            } finally {
              setTesting(false);
            }
          }}
          style={{
            borderRadius: 18,
            backgroundColor: colors.accent,
            padding: 16,
            alignItems: "center",
          }}
        >
          <Text style={{ color: "#fff", fontWeight: "800" }}>
            {testing ? "Testing..." : "Test connection"}
          </Text>
        </Pressable>

        {props.onDelete ? (
          <Pressable
            onPress={props.onDelete}
            style={{
              borderRadius: 18,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 16,
              alignItems: "center",
            }}
          >
            <Text style={{ color: colors.danger, fontWeight: "800" }}>Delete provider</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

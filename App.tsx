import React from "react";
import { StatusBar, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { AppShell } from "./src/shell/AppShell";
import { colors } from "./src/theme/colors";

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.background }}>
        <StatusBar barStyle="dark-content" />
        <View style={{ flex: 1, backgroundColor: colors.background }}>
          <AppShell />
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

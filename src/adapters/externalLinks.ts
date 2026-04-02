import { Linking } from "react-native";

export interface ExternalLinksAdapter {
  open(url: string): Promise<void>;
}

export function createExternalLinksAdapter(): ExternalLinksAdapter {
  return {
    async open(url: string) {
      await Linking.openURL(url);
    },
  };
}

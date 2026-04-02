import * as Clipboard from "expo-clipboard";

export interface ClipboardAdapter {
  setString(value: string): Promise<void>;
}

export function createClipboardAdapter(): ClipboardAdapter {
  return {
    async setString(value: string) {
      await Clipboard.setStringAsync(value);
    },
  };
}

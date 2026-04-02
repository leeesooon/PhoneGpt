import * as FileSystem from "expo-file-system";
import { Attachment, AttachmentKind } from "../types/chat";
import { createId } from "../utils/conversation";

const TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "markdown",
  "json",
  "js",
  "ts",
  "tsx",
  "jsx",
  "css",
  "html",
  "csv",
  "xml",
  "yaml",
  "yml",
]);

function getExtension(name: string): string {
  const parts = name.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

export function createAttachment(params: {
  uri: string;
  name: string;
  kind: AttachmentKind;
  mimeType?: string;
  extractedText?: string;
}): Attachment {
  return {
    id: createId("attachment"),
    uri: params.uri,
    name: params.name,
    kind: params.kind,
    mimeType: params.mimeType,
    extractedText: params.extractedText,
  };
}

export async function createDocumentAttachment(params: {
  uri: string;
  name: string;
  mimeType?: string;
}): Promise<Attachment> {
  const extension = getExtension(params.name);

  if (TEXT_EXTENSIONS.has(extension)) {
    try {
      const extractedText = await FileSystem.readAsStringAsync(params.uri);
      return createAttachment({
        ...params,
        kind: "document",
        extractedText: extractedText.slice(0, 12000),
      });
    } catch {
      // fallback below
    }
  }

  const extractedText = ["pdf", "docx", "doc"].includes(extension)
    ? `Attached file: ${params.name}. The file is included, but text extraction for this format is limited on-device. Consider OCR or server-side parsing for best results.`
    : `Attached file: ${params.name}`;

  return createAttachment({
    ...params,
    kind: "document",
    extractedText,
  });
}

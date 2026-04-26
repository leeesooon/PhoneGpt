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

async function readTextFileContents(uri: string): Promise<string> {
  try {
    return await FileSystem.readAsStringAsync(uri);
  } catch {
    const response = await fetch(uri);
    if (!response.ok) {
      throw new Error(`Failed to read local file: ${response.status}`);
    }
    return await response.text();
  }
}

export function createAttachment(params: {
  uri: string;
  name: string;
  kind: AttachmentKind;
  mimeType?: string;
  dataUri?: string;
  extractedText?: string;
}): Attachment {
  return {
    id: createId("attachment"),
    uri: params.uri,
    name: params.name,
    kind: params.kind,
    mimeType: params.mimeType,
    dataUri: params.dataUri,
    extractedText: params.extractedText,
  };
}

export async function createImageAttachment(params: {
  uri: string;
  name: string;
  mimeType?: string;
  base64?: string;
}): Promise<Attachment> {
  const mimeType = params.mimeType || (getExtension(params.name) === "png" ? "image/png" : "image/jpeg");

  if (params.base64) {
    return createAttachment({
      ...params,
      kind: "image",
      mimeType,
      dataUri: `data:${mimeType};base64,${params.base64}`,
    });
  }

  try {
    const base64 = await FileSystem.readAsStringAsync(params.uri, {
      encoding: "base64",
    });

    return createAttachment({
      ...params,
      kind: "image",
      mimeType,
      dataUri: `data:${mimeType};base64,${base64}`,
    });
  } catch {
    return createAttachment({
      ...params,
      kind: "image",
      mimeType,
    });
  }
}

export async function createDocumentAttachment(params: {
  uri: string;
  name: string;
  mimeType?: string;
}): Promise<Attachment> {
  const extension = getExtension(params.name);

  if (TEXT_EXTENSIONS.has(extension)) {
    try {
      const extractedText = await readTextFileContents(params.uri);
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

import { OcrResult } from "../types/chat";

export interface OcrService {
  extractText(uri: string): Promise<OcrResult>;
}

export function createOcrService(fallbackText = ""): OcrService {
  return {
    async extractText(uri: string) {
      if (!uri) {
        throw new Error("Invalid OCR input.");
      }

      return {
        text: fallbackText || `Extracted text from ${uri}`,
        provider: "mock-ocr",
        confidence: 0.9,
      };
    },
  };
}

import { ChatController } from "../../src/features/chat/chatController";
import { createMockChatApi } from "../../src/services/chatApi";
import { createAttachment } from "../../src/services/files";
import { createOcrService } from "../../src/services/ocr";
import { createSearchApi } from "../../src/services/searchApi";
import { createWebpageService } from "../../src/services/webpage";
import { createChatStore } from "../../src/store/chatStore";

describe("phase 5 attachments", () => {
  it("adds OCR text to document attachments before sending", async () => {
    const store = createChatStore();
    const controller = new ChatController({
      store,
      chatApi: createMockChatApi(["Processed attachment"]),
      searchApi: createSearchApi([]),
      ocrService: createOcrService("Document text"),
      webpageService: createWebpageService(async () => new Response("<title>Example</title><p>Body</p>")),
    });

    const attachment = createAttachment({
      uri: "file://doc.pdf",
      name: "doc.pdf",
      kind: "document",
      mimeType: "application/pdf",
    });

    await controller.sendUserMessage({
      content: "Summarize this",
      attachments: [attachment],
    });

    const conversation = store.getState().conversations[0];
    expect(conversation.messages[0].attachments?.[0].extractedText).toBe("Document text");
    expect(conversation.messages[1].content).toBe("Processed attachment");
  });

  it("falls back when OCR fails", async () => {
    const store = createChatStore();
    const controller = new ChatController({
      store,
      chatApi: createMockChatApi(["Fallback path"]),
      searchApi: createSearchApi([]),
      ocrService: {
        async extractText() {
          throw new Error("ocr failed");
        },
      },
      webpageService: createWebpageService(async () => new Response("<title>Example</title><p>Body</p>")),
    });

    const attachment = createAttachment({
      uri: "file://scan.pdf",
      name: "scan.pdf",
      kind: "document",
    });

    await controller.sendUserMessage({ content: "Read this", attachments: [attachment] });

    const fallback = store.getState().conversations[0].messages[0].attachments?.[0].extractedText;
    expect(fallback).toBe("Attachment fallback: scan.pdf");
  });
});

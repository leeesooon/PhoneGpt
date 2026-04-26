import { buildApiMessages } from "../../src/services/chatApi";

describe("chat api attachments", () => {
  it("serializes image attachments as data URLs when available", () => {
    const messages = buildApiMessages([
      {
        id: "m1",
        role: "user",
        content: "Describe this image",
        createdAt: new Date().toISOString(),
        attachments: [
          {
            id: "a1",
            kind: "image",
            name: "photo.jpg",
            uri: "file:///photo.jpg",
            dataUri: "data:image/jpeg;base64,abc123",
          },
        ],
      },
    ]);

    expect(messages[0].content).toEqual([
      { type: "text", text: "Describe this image" },
      { type: "image_url", image_url: { url: "data:image/jpeg;base64,abc123" } },
    ]);
  });

  it("includes document text in the request payload", () => {
    const messages = buildApiMessages([
      {
        id: "m1",
        role: "user",
        content: "Summarize this",
        createdAt: new Date().toISOString(),
        attachments: [
          {
            id: "d1",
            kind: "document",
            name: "notes.txt",
            uri: "file:///notes.txt",
            extractedText: "Line one\nLine two",
          },
        ],
      },
    ]);

    expect(messages[0].content).toEqual([
      { type: "text", text: "Summarize this" },
      { type: "text", text: "Attached document: notes.txt\nLine one\nLine two" },
    ]);
  });
});

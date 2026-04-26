import { createDocumentAttachment, createImageAttachment } from "../../src/services/files";
import * as FileSystem from "expo-file-system";
import { vi } from "vitest";

describe("file helpers", () => {
  it("builds a data URI from picker base64 for images", async () => {
    const attachment = await createImageAttachment({
      uri: "content://image/1",
      name: "sample.png",
      mimeType: "image/png",
      base64: "abc123",
    });

    expect(attachment.kind).toBe("image");
    expect(attachment.dataUri).toBe("data:image/png;base64,abc123");
  });

  it("falls back to fetch for text documents when direct file reads fail", async () => {
    vi.spyOn(FileSystem, "readAsStringAsync").mockRejectedValueOnce(new Error("no direct access"));
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response("# Title\n\nhello markdown") as Response,
    );

    const attachment = await createDocumentAttachment({
      uri: "content://docs/sample-brief.md",
      name: "sample-brief.md",
      mimeType: "text/markdown",
    });

    expect(fetchSpy).toHaveBeenCalledWith("content://docs/sample-brief.md");
    expect(attachment.extractedText).toContain("hello markdown");

    fetchSpy.mockRestore();
  });
});

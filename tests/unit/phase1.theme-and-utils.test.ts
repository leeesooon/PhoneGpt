import { colors } from "../../src/theme/colors";
import { createMemoryStorage } from "../../src/adapters/storage";
import { truncate } from "../../src/utils/format";

describe("phase 1 shell", () => {
  it("defines a non-empty theme palette", () => {
    expect(colors.background).toBeTruthy();
    expect(colors.accent).toBeTruthy();
  });

  it("persists values in memory storage", async () => {
    const storage = createMemoryStorage();
    await storage.setItem("key", "value");
    await expect(storage.getItem("key")).resolves.toBe("value");
  });

  it("truncates long strings for compact mobile UI", () => {
    expect(truncate("abcdefghijklmnopqrstuvwxyz", 10)).toBe("abcdefghi...");
  });
});

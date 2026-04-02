import { afterEach, vi } from "vitest";

vi.mock("expo-file-system", () => ({
  readAsStringAsync: vi.fn(async () => "mock file contents"),
}));

afterEach(() => {
  vi.restoreAllMocks();
});

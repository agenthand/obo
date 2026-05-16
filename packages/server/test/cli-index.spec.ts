import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const commandSpies = vi.hoisted(() => ({
  status: vi.fn(async () => {}),
  doctor: vi.fn(async () => {}),
  tabs: vi.fn(async () => {}),
  newTab: vi.fn(async () => {}),
  close: vi.fn(async () => {}),
  attach: vi.fn(async () => {}),
  snapshot: vi.fn(async () => {}),
  screenshot: vi.fn(async () => {}),
  open: vi.fn(async () => {}),
  click: vi.fn(async () => {}),
  type: vi.fn(async () => {}),
  scroll: vi.fn(async () => {}),
  evaluate: vi.fn(async () => {}),
  extract: vi.fn(async () => {}),
  upload: vi.fn(async () => {}),
  wait: vi.fn(async () => {}),
}));

vi.mock("../src/cli/commands.js", () => commandSpies);

import { runCommand } from "../src/cli/index.js";

describe("cli runCommand", () => {
  let exitSpy: ReturnType<typeof vi.spyOn>;
  let errorSpy: ReturnType<typeof vi.spyOn>;
  let logSpy: ReturnType<typeof vi.spyOn>;
  const originalUrl = process.env.OBO_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OBO_URL = originalUrl;
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    exitSpy = vi.spyOn(process, "exit").mockImplementation(((code?: string | number | null) => {
      throw new Error(`EXIT_${code ?? 0}`);
    }) as any);
  });

  afterEach(() => {
    errorSpy.mockRestore();
    logSpy.mockRestore();
    exitSpy.mockRestore();
    process.env.OBO_URL = originalUrl;
  });

  it("forwards args and parses --url", async () => {
    await runCommand("extract", ["123", "--format", "md", "--url", "http://127.0.0.1:8899"]);

    expect(process.env.OBO_URL).toBe("http://127.0.0.1:8899");
    expect(commandSpies.extract).toHaveBeenCalledWith(["123", "--format", "md"]);
  });

  it("aliases navigate to open command", async () => {
    await runCommand("navigate", ["321", "https://example.com"]);
    expect(commandSpies.open).toHaveBeenCalledWith(["321", "https://example.com"]);
  });

  it("unknown command exits with code 1", async () => {
    await expect(runCommand("nope", [])).rejects.toThrow("EXIT_1");
    expect(errorSpy).toHaveBeenCalledWith("Unknown command: nope");
  });

  it("command failure exits with code 1 and error message", async () => {
    commandSpies.extract.mockRejectedValueOnce(new Error("boom"));
    await expect(runCommand("extract", ["1"])).rejects.toThrow("EXIT_1");
    expect(errorSpy).toHaveBeenCalledWith("Error: boom");
  });
});

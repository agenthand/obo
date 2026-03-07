import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { extract, wait } from "../src/cli/commands.js";
import { api } from "../src/cli/api.js";

vi.mock("../src/cli/api.js", () => ({
  api: vi.fn(),
}));

describe("cli commands", () => {
  let stdoutSpy: ReturnType<typeof vi.spyOn>;
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    stdoutSpy = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    stdoutSpy.mockRestore();
    logSpy.mockRestore();
  });

  it("extract --format md writes markdown to stdout", async () => {
    vi.mocked(api).mockResolvedValueOnce("# Page\n\nBody");

    await extract(["123", "--format", "md"]);

    expect(api).toHaveBeenCalledWith("/extract?tabId=123&format=md");
    expect(stdoutSpy).toHaveBeenCalledWith("# Page\n\nBody");
    expect(stdoutSpy).toHaveBeenCalledWith("\n");
  });

  it("extract defaults to json and logs output", async () => {
    vi.mocked(api).mockResolvedValueOnce({ title: "Example" });

    await extract(["123"]);

    expect(api).toHaveBeenCalledWith("/extract?tabId=123&format=json");
    expect(logSpy).toHaveBeenCalledWith('{\n  "title": "Example"\n}');
  });

  it("wait --load prints timeout status when timedOut=true", async () => {
    vi.mocked(api).mockResolvedValueOnce({
      ok: false,
      timedOut: true,
      fallbackUsed: true,
    });

    await wait(["9", "--load", "--timeout", "500"]);

    expect(api).toHaveBeenCalledWith("/wait/load", {
      body: { tabId: 9, timeout: 500 },
    });
    expect(logSpy).toHaveBeenCalledWith("Page load wait timed out");
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { attach, doctor, extract, newTab, wait } from "../src/cli/commands.js";
import { api } from "../src/cli/api.js";

vi.mock("../src/cli/api.js", () => ({
  api: vi.fn(),
  getBaseUrl: vi.fn(() => "http://127.0.0.1:3333"),
}));

describe("cli commands", () => {
  let stdoutSpy: ReturnType<typeof vi.spyOn>;
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    process.exitCode = undefined;
    stdoutSpy = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    process.exitCode = undefined;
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

  it("new forwards semantic group title", async () => {
    vi.mocked(api).mockResolvedValueOnce({ id: 1 });

    await newTab(["https://example.com", "--group", "Market Research"]);

    expect(api).toHaveBeenCalledWith("/tab/new", {
      body: { url: "https://example.com", groupTitle: "Market Research" },
    });
  });

  it("attach forwards semantic group title", async () => {
    vi.mocked(api).mockResolvedValueOnce({ ok: true });

    await attach(["123", "--group", "Market Research"]);

    expect(api).toHaveBeenCalledWith("/tab/activate", {
      body: { tabId: 123, groupTitle: "Market Research" },
    });
  });

  it("doctor prints the start command when the server is unreachable", async () => {
    vi.mocked(api).mockRejectedValueOnce(new Error("Cannot connect"));

    await doctor();

    expect(logSpy).toHaveBeenCalledWith("Server: not reachable");
    expect(logSpy).toHaveBeenCalledWith("  npx @agenthand/obo");
    expect(process.exitCode).toBe(1);
  });

  it("doctor reports ready when the extension is connected", async () => {
    vi.mocked(api).mockResolvedValueOnce({
      connected: true,
      extensionVersion: "0.3.1",
      sessions: [{ tabId: 1 }],
    });

    await doctor();

    expect(logSpy).toHaveBeenCalledWith("Extension: connected 0.3.1");
    expect(logSpy).toHaveBeenCalledWith("Attached tabs: 1");
    expect(logSpy).toHaveBeenCalledWith("OK: OBO is ready.");
    expect(process.exitCode).toBeUndefined();
  });
});

import Fastify from "fastify";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { registerSnapshotRoute } from "../src/routes/snapshot.js";
import { registerExtractRoute } from "../src/routes/extract.js";
import { registerWaitRoute } from "../src/routes/wait.js";
import { registerEvaluateRoute } from "../src/routes/evaluate.js";
import { registerTabsRoute } from "../src/routes/tabs.js";

type WsStub = {
  connected: boolean;
  sendCommand: ReturnType<typeof vi.fn>;
};

function makeWsStub(connected = true, result: unknown = { ok: true }): WsStub {
  return {
    connected,
    sendCommand: vi.fn().mockResolvedValue(result),
  };
}

describe("server routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("snapshot: returns 503 with code when extension is disconnected", async () => {
    const app = Fastify();
    const ws = makeWsStub(false);
    registerSnapshotRoute(app, ws as any);
    await app.ready();

    const res = await app.inject({
      method: "GET",
      url: "/snapshot?tabId=123",
    });

    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({
      code: "EXTENSION_NOT_CONNECTED",
      error: "Extension not connected",
    });
    await app.close();
  });

  it("snapshot: returns text format and forwards interactive flag", async () => {
    const app = Fastify();
    const ws = makeWsStub(true, { text: "snapshot-body" });
    registerSnapshotRoute(app, ws as any);
    await app.ready();

    const res = await app.inject({
      method: "GET",
      url: "/snapshot?tabId=123&format=text&interactive=true",
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("text/plain");
    expect(res.body).toBe("snapshot-body");
    expect(ws.sendCommand).toHaveBeenCalledWith({
      action: "snapshot",
      tabId: 123,
      interactiveOnly: true,
    });
    await app.close();
  });

  it("extract: returns markdown as text/plain", async () => {
    const app = Fastify();
    const ws = makeWsStub(true, "# Title\n\nContent");
    registerExtractRoute(app, ws as any);
    await app.ready();

    const res = await app.inject({
      method: "GET",
      url: "/extract?tabId=321&format=md",
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("text/plain");
    expect(res.body).toContain("# Title");
    expect(ws.sendCommand).toHaveBeenCalledWith({
      action: "extract",
      tabId: 321,
      format: "md",
    });
    await app.close();
  });

  it("extract: defaults to json format", async () => {
    const app = Fastify();
    const ws = makeWsStub(true, { title: "Example" });
    registerExtractRoute(app, ws as any);
    await app.ready();

    const res = await app.inject({
      method: "GET",
      url: "/extract?tabId=321",
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ title: "Example" });
    expect(ws.sendCommand).toHaveBeenCalledWith({
      action: "extract",
      tabId: 321,
      format: "json",
    });
    await app.close();
  });

  it("wait/load: returns structured result from extension", async () => {
    const app = Fastify();
    const ws = makeWsStub(true, { ok: false, timedOut: true, fallbackUsed: true });
    registerWaitRoute(app, ws as any);
    await app.ready();

    const res = await app.inject({
      method: "POST",
      url: "/wait/load",
      payload: { tabId: 9, timeout: 1000 },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: false, timedOut: true, fallbackUsed: true });
    expect(ws.sendCommand).toHaveBeenCalledWith({
      action: "wait:load",
      tabId: 9,
      timeout: 1000,
    });
    await app.close();
  });

  it("tab/new: forwards semantic group title", async () => {
    const app = Fastify();
    const ws = makeWsStub(true, { id: 1 });
    registerTabsRoute(app, ws as any);
    await app.ready();

    const res = await app.inject({
      method: "POST",
      url: "/tab/new",
      payload: { url: "https://example.com", groupTitle: "Market Research" },
    });

    expect(res.statusCode).toBe(200);
    expect(ws.sendCommand).toHaveBeenCalledWith({
      action: "tab:new",
      url: "https://example.com",
      groupTitle: "Market Research",
    });
    await app.close();
  });

  it("tab/activate: forwards semantic group title", async () => {
    const app = Fastify();
    const ws = makeWsStub(true, { ok: true });
    registerTabsRoute(app, ws as any);
    await app.ready();

    const res = await app.inject({
      method: "POST",
      url: "/tab/activate",
      payload: { tabId: 7, groupTitle: "Market Research" },
    });

    expect(res.statusCode).toBe(200);
    expect(ws.sendCommand).toHaveBeenCalledWith({
      action: "tab:activate",
      tabId: 7,
      groupTitle: "Market Research",
    });
    await app.close();
  });

  it("wait/idle: validates required tabId with error code", async () => {
    const app = Fastify();
    const ws = makeWsStub(true);
    registerWaitRoute(app, ws as any);
    await app.ready();

    const res = await app.inject({
      method: "POST",
      url: "/wait/idle",
      payload: {},
    });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({
      code: "TAB_ID_REQUIRED",
      error: "tabId is required",
    });
    await app.close();
  });

  it("evaluate: maps timeout errors to REQUEST_TIMEOUT", async () => {
    const app = Fastify();
    const ws = makeWsStub(true);
    ws.sendCommand.mockRejectedValue(new Error("command timeout"));
    registerEvaluateRoute(app, ws as any);
    await app.ready();

    const res = await app.inject({
      method: "POST",
      url: "/evaluate",
      payload: { tabId: 7, expression: "1+1" },
    });

    expect(res.statusCode).toBe(504);
    expect(res.json()).toMatchObject({
      code: "REQUEST_TIMEOUT",
      error: "Request timeout",
    });
    await app.close();
  });
});

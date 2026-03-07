import Fastify from "fastify";
import { describe, expect, it } from "vitest";
import { registerSnapshotRoute } from "../src/routes/snapshot.js";
import { registerExtractRoute } from "../src/routes/extract.js";
import { registerEvaluateRoute } from "../src/routes/evaluate.js";
import { registerWaitRoute } from "../src/routes/wait.js";

type WsStub = {
  connected: boolean;
  sendCommand: (cmd: unknown) => Promise<unknown>;
};

const disconnectedWs: WsStub = {
  connected: false,
  sendCommand: async () => ({ ok: true }),
};

describe("error code contract", () => {
  it("disconnected errors always include code field", async () => {
    const app = Fastify();
    registerSnapshotRoute(app, disconnectedWs as any);
    registerExtractRoute(app, disconnectedWs as any);
    registerEvaluateRoute(app, disconnectedWs as any);
    registerWaitRoute(app, disconnectedWs as any);
    registerClickRoute(app, disconnectedWs as any);
    registerNavigateRoute(app, disconnectedWs as any);
    registerScrollRoute(app, disconnectedWs as any);
    registerTypeRoute(app, disconnectedWs as any);
    registerUploadRoute(app, disconnectedWs as any);
    registerTabsRoute(app, disconnectedWs as any);
    await app.ready();

    const cases = [
      { method: "GET", url: "/snapshot?tabId=1" },
      { method: "GET", url: "/extract?tabId=1" },
      { method: "POST", url: "/evaluate", payload: { tabId: 1, expression: "1+1" } },
      { method: "POST", url: "/wait/load", payload: { tabId: 1 } },
      { method: "POST", url: "/wait/idle", payload: { tabId: 1 } },
      { method: "GET", url: "/tabs" },
      { method: "POST", url: "/tab/new", payload: {} },
      { method: "POST", url: "/tab/close", payload: { tabId: 1 } },
      { method: "POST", url: "/tab/activate", payload: { tabId: 1 } },
      { method: "POST", url: "/click", payload: { tabId: 1, ref: "@e1" } },
      { method: "POST", url: "/navigate", payload: { tabId: 1, url: "https://example.com" } },
      { method: "POST", url: "/scroll", payload: { tabId: 1, deltaY: 100 } },
      { method: "POST", url: "/type", payload: { tabId: 1, text: "hello" } },
      { method: "POST", url: "/upload", payload: { tabId: 1, files: ["/tmp/x.txt"] } },
    ] as const;

    for (const req of cases) {
      const res = await app.inject(req as any);
      expect(res.statusCode).toBe(503);
      expect(res.json()).toMatchObject({
        code: "EXTENSION_NOT_CONNECTED",
        error: "Extension not connected",
      });
    }

    await app.close();
  });

  it("validation errors include stable code field", async () => {
    const app = Fastify();
    const ws: WsStub = {
      connected: true,
      sendCommand: async () => ({ ok: true }),
    };
    registerSnapshotRoute(app, ws as any);
    registerExtractRoute(app, ws as any);
    registerEvaluateRoute(app, ws as any);
    registerWaitRoute(app, ws as any);
    registerClickRoute(app, ws as any);
    registerNavigateRoute(app, ws as any);
    registerScrollRoute(app, ws as any);
    registerTypeRoute(app, ws as any);
    registerUploadRoute(app, ws as any);
    registerTabsRoute(app, ws as any);
    await app.ready();

    const cases = [
      { method: "GET", url: "/snapshot", code: "TAB_ID_REQUIRED" },
      { method: "GET", url: "/extract", code: "TAB_ID_REQUIRED" },
      { method: "POST", url: "/evaluate", payload: { tabId: 1 }, code: "EXPRESSION_REQUIRED" },
      { method: "POST", url: "/wait/load", payload: {}, code: "TAB_ID_REQUIRED" },
      { method: "POST", url: "/wait/idle", payload: {}, code: "TAB_ID_REQUIRED" },
      { method: "POST", url: "/tab/close", payload: {}, code: "TAB_ID_REQUIRED" },
      { method: "POST", url: "/tab/activate", payload: {}, code: "TAB_ID_REQUIRED" },
      { method: "POST", url: "/click", payload: { tabId: 1 }, code: "TARGET_REQUIRED" },
      { method: "POST", url: "/navigate", payload: { tabId: 1 }, code: "URL_REQUIRED" },
      { method: "POST", url: "/scroll", payload: {}, code: "TAB_ID_REQUIRED" },
      { method: "POST", url: "/type", payload: { tabId: 1 }, code: "TEXT_REQUIRED" },
      { method: "POST", url: "/upload", payload: { tabId: 1 }, code: "FILES_REQUIRED" },
    ] as const;

    for (const req of cases) {
      const res = await app.inject(req as any);
      expect(res.statusCode).toBe(400);
      expect(res.json()).toMatchObject({
        code: req.code,
      });
    }

    await app.close();
  });
});
import { registerClickRoute } from "../src/routes/click.js";
import { registerNavigateRoute } from "../src/routes/navigate.js";
import { registerScrollRoute } from "../src/routes/scroll.js";
import { registerTypeRoute } from "../src/routes/type.js";
import { registerUploadRoute } from "../src/routes/upload.js";
import { registerTabsRoute } from "../src/routes/tabs.js";

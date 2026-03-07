import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import type { AddressInfo } from "node:net";
import { createServer } from "../src/server.js";

function waitForOpen(ws: WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    ws.once("open", () => resolve());
    ws.once("error", reject);
  });
}

function waitForMessage<T = unknown>(ws: WebSocket): Promise<T> {
  return new Promise((resolve, reject) => {
    ws.once("message", (data) => {
      try {
        resolve(JSON.parse(data.toString()) as T);
      } catch (err) {
        reject(err);
      }
    });
    ws.once("error", reject);
  });
}

describe("server e2e with fake extension websocket", () => {
  let ws: WebSocket | null = null;
  let app: Awaited<ReturnType<typeof createServer>> | null = null;

  afterEach(async () => {
    if (ws) {
      ws.close();
      ws = null;
    }
    if (app) {
      await app.close();
      app = null;
    }
  });

  it("handles /extract through websocket command roundtrip", async () => {
    app = await createServer({
      host: "127.0.0.1",
      port: 0,
      verbose: false,
    });

    const address = app.server.address() as AddressInfo;
    ws = new WebSocket(`ws://127.0.0.1:${address.port}/ws`);
    await waitForOpen(ws);

    ws.send(
      JSON.stringify({
        id: "hello-1",
        type: "hello",
        extensionVersion: "test-ext",
      }),
    );

    const extractFetch = fetch(`http://127.0.0.1:${address.port}/extract?tabId=12&format=json`);
    const commandRequest = await waitForMessage<{
      type: string;
      requestId: string;
      command: { action: string; tabId: number; format: string };
    }>(ws);

    expect(commandRequest.type).toBe("command:request");
    expect(commandRequest.command).toMatchObject({
      action: "extract",
      tabId: 12,
      format: "json",
    });

    ws.send(
      JSON.stringify({
        id: "resp-1",
        type: "command:response",
        requestId: commandRequest.requestId,
        result: { title: "Roundtrip OK" },
      }),
    );

    const response = await extractFetch;
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json).toEqual({ title: "Roundtrip OK" });
  });
});

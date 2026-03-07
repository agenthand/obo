import { describe, expect, it } from "vitest";
import { WsHandler } from "../src/ws-handler.js";

type EventName = "message" | "close" | "error";
type Listener = (arg?: any) => void;

class FakeWebSocket {
  readyState = 1;
  sent: string[] = [];
  private listeners = new Map<EventName, Listener[]>();

  on(event: EventName, listener: Listener) {
    const list = this.listeners.get(event) ?? [];
    list.push(listener);
    this.listeners.set(event, list);
  }

  send(payload: string) {
    this.sent.push(payload);
  }

  close() {
    this.emit("close");
  }

  emit(event: EventName, payload?: any) {
    const list = this.listeners.get(event) ?? [];
    for (const listener of list) listener(payload);
  }
}

describe("WsHandler", () => {
  it("throws when sending command while disconnected", async () => {
    const handler = new WsHandler();
    await expect(handler.sendCommand({ action: "tabs:list" })).rejects.toThrow(
      "Extension not connected",
    );
  });

  it("resolves pending command on command:response", async () => {
    const handler = new WsHandler();
    const ws = new FakeWebSocket();
    handler.handleConnection(ws as any);

    const commandPromise = handler.sendCommand({ action: "tabs:list" });

    expect(ws.sent.length).toBe(1);
    const outbound = JSON.parse(ws.sent[0]) as { requestId: string };

    ws.emit(
      "message",
      Buffer.from(
        JSON.stringify({
          id: "msg-1",
          type: "command:response",
          requestId: outbound.requestId,
          result: { ok: true },
        }),
      ),
    );

    await expect(commandPromise).resolves.toEqual({ ok: true });
  });

  it("rejects pending command when websocket closes", async () => {
    const handler = new WsHandler();
    const ws = new FakeWebSocket();
    handler.handleConnection(ws as any);

    const commandPromise = handler.sendCommand({ action: "tabs:list" });
    ws.emit("close");

    await expect(commandPromise).rejects.toThrow("Extension disconnected");
  });
});

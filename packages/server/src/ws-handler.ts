import type { WebSocket } from "ws";
import type {
  ExtensionToServerMessage,
  ServerToExtensionMessage,
  SessionInfo,
} from "@obo/shared";

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

const REQUEST_TIMEOUT = 30_000;

export class WsHandler {
  private ws: WebSocket | null = null;
  private pendingRequests = new Map<string, PendingRequest>();
  private sessions: SessionInfo[] = [];
  private extensionVersion: string | null = null;
  private pingInterval: ReturnType<typeof setInterval> | null = null;

  get connected(): boolean {
    return this.ws !== null && this.ws.readyState === 1; // WebSocket.OPEN
  }

  get currentSessions(): SessionInfo[] {
    return this.sessions;
  }

  get version(): string | null {
    return this.extensionVersion;
  }

  handleConnection(ws: WebSocket): void {
    // Only allow one extension connection at a time
    if (this.ws) {
      console.log("[OBO] Replacing existing extension connection");
      this.ws.close();
    }

    this.ws = ws;
    console.log("[OBO] Extension connected");

    // Ping every 20s to keep alive
    this.pingInterval = setInterval(() => {
      if (this.connected) {
        this.sendToExtension({ id: crypto.randomUUID(), type: "ping" });
      }
    }, 20_000);

    ws.on("message", (data: Buffer) => {
      try {
        const msg = JSON.parse(data.toString()) as ExtensionToServerMessage;
        this.handleMessage(msg);
      } catch (err) {
        console.error("[OBO] Failed to parse extension message:", err);
      }
    });

    ws.on("close", () => {
      console.log("[OBO] Extension disconnected");
      if (this.ws === ws) {
        this.ws = null;
        this.sessions = [];
        if (this.pingInterval) {
          clearInterval(this.pingInterval);
          this.pingInterval = null;
        }
      }
      // Reject all pending requests
      for (const [id, req] of this.pendingRequests) {
        clearTimeout(req.timer);
        req.reject(new Error("Extension disconnected"));
        this.pendingRequests.delete(id);
      }
    });

    ws.on("error", (err) => {
      console.error("[OBO] WebSocket error:", err);
    });
  }

  async sendCommand(command: object): Promise<unknown> {
    if (!this.connected) {
      throw new Error("Extension not connected");
    }

    const requestId = crypto.randomUUID();

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingRequests.delete(requestId);
        reject(new Error("Command timed out"));
      }, REQUEST_TIMEOUT);

      this.pendingRequests.set(requestId, { resolve, reject, timer });

      this.sendToExtension({
        id: crypto.randomUUID(),
        type: "command:request",
        requestId,
        command,
      } as ServerToExtensionMessage);
    });
  }

  private handleMessage(msg: ExtensionToServerMessage): void {
    switch (msg.type) {
      case "hello":
        this.extensionVersion = msg.extensionVersion;
        console.log(`[OBO] Extension version: ${msg.extensionVersion}`);
        break;

      case "session:update":
        this.sessions = msg.sessions;
        console.log(`[OBO] Sessions updated: ${this.sessions.length} active`);
        break;

      case "command:response": {
        const pending = this.pendingRequests.get(msg.requestId);
        if (pending) {
          clearTimeout(pending.timer);
          this.pendingRequests.delete(msg.requestId);
          if (msg.error) {
            pending.reject(new Error(msg.error));
          } else {
            pending.resolve(msg.result);
          }
        }
        break;
      }

      case "pong":
        // heartbeat response, ignore
        break;
    }
  }

  private sendToExtension(msg: ServerToExtensionMessage): void {
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify(msg));
    }
  }
}

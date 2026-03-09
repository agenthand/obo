import type {
  ExtensionToServerMessage,
  ServerToExtensionMessage,
} from "@obo/shared";

type MessageHandler = (msg: ServerToExtensionMessage) => void;

const PING_INTERVAL = 20_000;

interface WsClientOptions {
  reconnectIntervalMs?: number;
  enabled?: boolean;
}

export class WsClient {
  private ws: WebSocket | null = null;
  private url: string;
  private onMessage: MessageHandler;
  private onStatusChange: (connected: boolean) => void;
  private enabled: boolean;
  private reconnectIntervalMs: number;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private manualClose = false;
  private _connected = false;

  constructor(
    url: string,
    onMessage: MessageHandler,
    onStatusChange: (connected: boolean) => void,
    options: WsClientOptions = {},
  ) {
    this.url = url;
    this.onMessage = onMessage;
    this.onStatusChange = onStatusChange;
    this.enabled = options.enabled ?? true;
    this.reconnectIntervalMs = options.reconnectIntervalMs ?? 3000;
  }

  get connected(): boolean {
    return this._connected;
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  get currentUrl(): string {
    return this.url;
  }

  get retryInterval(): number {
    return this.reconnectIntervalMs;
  }

  setUrl(url: string): void {
    if (this.url === url) return;
    this.url = url;
    if (this.enabled) {
      this.reconnectNow();
    }
  }

  setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    if (enabled) {
      this.reconnectNow();
    } else {
      this.disconnect();
    }
  }

  connect(): void {
    if (!this.enabled) return;
    if (this.ws?.readyState === WebSocket.OPEN || this.ws?.readyState === WebSocket.CONNECTING) {
      return;
    }
    this.cleanupTimers();

    let socket: WebSocket;
    try {
      socket = new WebSocket(this.url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = socket;

    socket.onopen = () => {
      if (this.ws !== socket) return;
      if (!this.enabled) {
        this.manualClose = true;
        socket.close();
        return;
      }
      console.log("[OBO] WebSocket connected");
      this._connected = true;
      this.reconnectAttempt = 0;
      this.onStatusChange(true);
      this.startPing();
    };

    socket.onmessage = (event) => {
      if (this.ws !== socket) return;
      try {
        const msg = JSON.parse(event.data) as ServerToExtensionMessage;
        if (msg.type === "ping") {
          this.send({ id: msg.id, type: "pong" });
          return;
        }
        this.onMessage(msg);
      } catch (err) {
        console.error("[OBO] Failed to parse message:", err);
      }
    };

    socket.onclose = () => {
      if (this.ws === socket) {
        this.ws = null;
      }
      console.log("[OBO] WebSocket disconnected");
      if (this._connected) {
        this._connected = false;
        this.onStatusChange(false);
      }
      this.stopPing();
      const shouldReconnect = this.enabled && !this.manualClose;
      this.manualClose = false;
      if (shouldReconnect) {
        this.scheduleReconnect();
      }
    };

    socket.onerror = (err) => {
      console.error("[OBO] WebSocket error:", err);
      socket.close();
    };
  }

  send(msg: ExtensionToServerMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  reconnectNow(): void {
    if (!this.enabled) return;
    this.cleanupTimers();
    const wasConnected = this._connected;
    if (this.ws) {
      this.manualClose = true;
      this.ws.close();
      this.ws = null;
    }
    if (wasConnected) {
      this._connected = false;
      this.onStatusChange(false);
    }
    this.connect();
  }

  disconnect(): void {
    this.cleanupTimers();
    const wasConnected = this._connected;
    if (this.ws) {
      this.manualClose = true;
      this.ws.close();
      this.ws = null;
    }
    if (wasConnected) {
      this._connected = false;
      this.onStatusChange(false);
    }
  }

  private startPing(): void {
    this.stopPing();
    this.pingTimer = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: "ping" }));
      }
    }, PING_INTERVAL);
  }

  private stopPing(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;
    const delay = this.reconnectIntervalMs;
    console.log(`[OBO] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempt + 1})`);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.reconnectAttempt++;
      this.connect();
    }, delay);
  }

  private cleanupTimers(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopPing();
  }
}

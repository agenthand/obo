import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";

export function registerStatusRoute(app: FastifyInstance, ws: WsHandler) {
  app.get("/status", async () => {
    return {
      connected: ws.connected,
      extensionVersion: ws.version,
      sessions: ws.currentSessions,
    };
  });
}

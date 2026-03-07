import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";
import { sendError } from "./error-response.js";

export function registerWaitRoute(app: FastifyInstance, ws: WsHandler) {
  app.post<{ Body: { tabId: number; timeout?: number } }>("/wait/load", async (req, reply) => {
    if (!ws.connected) {
      return sendError(reply, 503, "EXTENSION_NOT_CONNECTED", "Extension not connected");
    }
    const { tabId, timeout } = req.body;
    if (!tabId) {
      return sendError(reply, 400, "TAB_ID_REQUIRED", "tabId is required");
    }
    return ws.sendCommand({ action: "wait:load", tabId, timeout });
  });

  app.post<{ Body: { tabId: number; timeout?: number; idleTime?: number } }>(
    "/wait/idle",
    async (req, reply) => {
      if (!ws.connected) {
        return sendError(reply, 503, "EXTENSION_NOT_CONNECTED", "Extension not connected");
      }
      const { tabId, timeout, idleTime } = req.body;
      if (!tabId) {
        return sendError(reply, 400, "TAB_ID_REQUIRED", "tabId is required");
      }
      return ws.sendCommand({ action: "wait:idle", tabId, timeout, idleTime });
    },
  );
}

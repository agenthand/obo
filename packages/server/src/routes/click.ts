import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";
import { sendError } from "./error-response.js";

export function registerClickRoute(app: FastifyInstance, ws: WsHandler) {
  app.post<{ Body: { tabId: number; ref?: string; x?: number; y?: number } }>(
    "/click",
    async (req, reply) => {
      if (!ws.connected) {
        return sendError(reply, 503, "EXTENSION_NOT_CONNECTED", "Extension not connected");
      }
      const { tabId, ref, x, y } = req.body;
      if (!tabId) {
        return sendError(reply, 400, "TAB_ID_REQUIRED", "tabId is required");
      }
      if (!ref && (x == null || y == null)) {
        return sendError(reply, 400, "TARGET_REQUIRED", "Either ref or x,y coordinates are required");
      }
      return ws.sendCommand({ action: "click", tabId, ref, x, y });
    },
  );
}

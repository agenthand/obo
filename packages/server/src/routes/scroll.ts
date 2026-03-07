import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";
import { sendError } from "./error-response.js";

export function registerScrollRoute(app: FastifyInstance, ws: WsHandler) {
  app.post<{ Body: { tabId: number; deltaX?: number; deltaY?: number; ref?: string } }>(
    "/scroll",
    async (req, reply) => {
      if (!ws.connected) {
        return sendError(reply, 503, "EXTENSION_NOT_CONNECTED", "Extension not connected");
      }
      const { tabId, deltaX, deltaY, ref } = req.body;
      if (!tabId) {
        return sendError(reply, 400, "TAB_ID_REQUIRED", "tabId is required");
      }
      return ws.sendCommand({ action: "scroll", tabId, deltaX, deltaY, ref });
    },
  );
}

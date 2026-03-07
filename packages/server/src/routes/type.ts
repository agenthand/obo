import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";
import { sendError } from "./error-response.js";

export function registerTypeRoute(app: FastifyInstance, ws: WsHandler) {
  app.post<{ Body: { tabId: number; ref?: string; text: string; submit?: boolean } }>(
    "/type",
    async (req, reply) => {
      if (!ws.connected) {
        return sendError(reply, 503, "EXTENSION_NOT_CONNECTED", "Extension not connected");
      }
      const { tabId, ref, text, submit } = req.body;
      if (!tabId) {
        return sendError(reply, 400, "TAB_ID_REQUIRED", "tabId is required");
      }
      if (text == null) {
        return sendError(reply, 400, "TEXT_REQUIRED", "text is required");
      }
      return ws.sendCommand({ action: "type", tabId, ref, text, submit });
    },
  );
}

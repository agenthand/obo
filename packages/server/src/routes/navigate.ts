import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";
import { sendError } from "./error-response.js";

export function registerNavigateRoute(app: FastifyInstance, ws: WsHandler) {
  app.post<{ Body: { tabId: number; url: string } }>("/navigate", async (req, reply) => {
    if (!ws.connected) {
      return sendError(reply, 503, "EXTENSION_NOT_CONNECTED", "Extension not connected");
    }
    const { tabId, url } = req.body;
    if (!tabId) {
      return sendError(reply, 400, "TAB_ID_REQUIRED", "tabId is required");
    }
    if (!url) {
      return sendError(reply, 400, "URL_REQUIRED", "url is required");
    }
    return ws.sendCommand({ action: "navigate", tabId, url });
  });
}

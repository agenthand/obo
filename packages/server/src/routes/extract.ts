import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";
import { sendError } from "./error-response.js";

export function registerExtractRoute(app: FastifyInstance, ws: WsHandler) {
  app.get<{ Querystring: { tabId?: string; format?: string } }>(
    "/extract",
    async (req, reply) => {
      if (!ws.connected) {
        return sendError(reply, 503, "EXTENSION_NOT_CONNECTED", "Extension not connected");
      }

      const tabId = req.query.tabId ? parseInt(req.query.tabId, 10) : undefined;
      if (!tabId) {
        return sendError(reply, 400, "TAB_ID_REQUIRED", "tabId query parameter is required");
      }

      const format = req.query.format === "md" ? "md" : "json";
      const result = await ws.sendCommand({
        action: "extract",
        tabId,
        format,
      });

      if (format === "md") {
        reply.header("Content-Type", "text/plain").send(result);
        return;
      }

      return result;
    },
  );
}

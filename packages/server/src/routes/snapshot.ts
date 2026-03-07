import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";
import { sendError } from "./error-response.js";

export function registerSnapshotRoute(app: FastifyInstance, ws: WsHandler) {
  app.get<{ Querystring: { tabId?: string; interactive?: string; format?: string } }>(
    "/snapshot",
    async (req, reply) => {
      if (!ws.connected) {
        return sendError(reply, 503, "EXTENSION_NOT_CONNECTED", "Extension not connected");
      }

      const tabId = req.query.tabId ? parseInt(req.query.tabId, 10) : undefined;
      if (!tabId) {
        return sendError(reply, 400, "TAB_ID_REQUIRED", "tabId query parameter is required");
      }

      const interactiveOnly = req.query.interactive === "true";
      const result = await ws.sendCommand({
        action: "snapshot",
        tabId,
        interactiveOnly,
      });

      // If format=text, return plain text
      if (req.query.format === "text") {
        const snapshot = result as { text: string };
        reply.header("Content-Type", "text/plain").send(snapshot.text);
        return;
      }

      return result;
    },
  );
}

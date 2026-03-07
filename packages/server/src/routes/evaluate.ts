import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";
import { sendError } from "./error-response.js";

export function registerEvaluateRoute(app: FastifyInstance, ws: WsHandler) {
  app.post<{ Body: { tabId: number; expression: string } }>(
    "/evaluate",
    async (req, reply) => {
      if (!ws.connected) {
        return sendError(reply, 503, "EXTENSION_NOT_CONNECTED", "Extension not connected");
      }
      const { tabId, expression } = req.body;
      if (!tabId) {
        return sendError(reply, 400, "TAB_ID_REQUIRED", "tabId is required");
      }
      if (!expression) {
        return sendError(reply, 400, "EXPRESSION_REQUIRED", "expression is required");
      }

      try {
        return await ws.sendCommand({ action: "evaluate", tabId, expression });
      } catch (error: any) {
        // Distinguish between timeout and other errors
        if (error.message?.includes("timeout")) {
          return sendError(reply, 504, "REQUEST_TIMEOUT", "Request timeout");
        }
        return sendError(reply, 500, "INTERNAL_ERROR", error.message || "Internal server error");
      }
    },
  );
}

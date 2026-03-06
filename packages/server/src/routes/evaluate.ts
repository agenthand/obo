import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";

export function registerEvaluateRoute(app: FastifyInstance, ws: WsHandler) {
  app.post<{ Body: { tabId: number; expression: string } }>(
    "/evaluate",
    async (req, reply) => {
      if (!ws.connected) {
        return reply.code(503).send({ error: "Extension not connected" });
      }
      const { tabId, expression } = req.body;
      if (!tabId) {
        return reply.code(400).send({ error: "tabId is required" });
      }
      if (!expression) {
        return reply.code(400).send({ error: "expression is required" });
      }

      try {
        return await ws.sendCommand({ action: "evaluate", tabId, expression });
      } catch (error: any) {
        // Distinguish between timeout and other errors
        if (error.message?.includes("timeout")) {
          return reply.code(504).send({ error: "Request timeout" });
        }
        return reply.code(500).send({
          error: error.message || "Internal server error"
        });
      }
    },
  );
}

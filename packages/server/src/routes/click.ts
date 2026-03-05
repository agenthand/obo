import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";

export function registerClickRoute(app: FastifyInstance, ws: WsHandler) {
  app.post<{ Body: { tabId: number; ref?: string; x?: number; y?: number } }>(
    "/click",
    async (req, reply) => {
      if (!ws.connected) {
        return reply.code(503).send({ error: "Extension not connected" });
      }
      const { tabId, ref, x, y } = req.body;
      if (!tabId) {
        return reply.code(400).send({ error: "tabId is required" });
      }
      if (!ref && (x == null || y == null)) {
        return reply
          .code(400)
          .send({ error: "Either ref or x,y coordinates are required" });
      }
      return ws.sendCommand({ action: "click", tabId, ref, x, y });
    },
  );
}

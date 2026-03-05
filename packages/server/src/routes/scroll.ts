import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";

export function registerScrollRoute(app: FastifyInstance, ws: WsHandler) {
  app.post<{ Body: { tabId: number; deltaX?: number; deltaY?: number; ref?: string } }>(
    "/scroll",
    async (req, reply) => {
      if (!ws.connected) {
        return reply.code(503).send({ error: "Extension not connected" });
      }
      const { tabId, deltaX, deltaY, ref } = req.body;
      if (!tabId) {
        return reply.code(400).send({ error: "tabId is required" });
      }
      return ws.sendCommand({ action: "scroll", tabId, deltaX, deltaY, ref });
    },
  );
}

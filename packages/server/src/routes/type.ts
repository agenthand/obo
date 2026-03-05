import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";

export function registerTypeRoute(app: FastifyInstance, ws: WsHandler) {
  app.post<{ Body: { tabId: number; ref?: string; text: string; submit?: boolean } }>(
    "/type",
    async (req, reply) => {
      if (!ws.connected) {
        return reply.code(503).send({ error: "Extension not connected" });
      }
      const { tabId, ref, text, submit } = req.body;
      if (!tabId) {
        return reply.code(400).send({ error: "tabId is required" });
      }
      if (text == null) {
        return reply.code(400).send({ error: "text is required" });
      }
      return ws.sendCommand({ action: "type", tabId, ref, text, submit });
    },
  );
}

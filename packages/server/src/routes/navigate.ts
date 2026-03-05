import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";

export function registerNavigateRoute(app: FastifyInstance, ws: WsHandler) {
  app.post<{ Body: { tabId: number; url: string } }>("/navigate", async (req, reply) => {
    if (!ws.connected) {
      return reply.code(503).send({ error: "Extension not connected" });
    }
    const { tabId, url } = req.body;
    if (!tabId) {
      return reply.code(400).send({ error: "tabId is required" });
    }
    if (!url) {
      return reply.code(400).send({ error: "url is required" });
    }
    return ws.sendCommand({ action: "navigate", tabId, url });
  });
}

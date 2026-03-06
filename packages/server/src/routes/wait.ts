import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";

export function registerWaitRoute(app: FastifyInstance, ws: WsHandler) {
  app.post<{ Body: { tabId: number; timeout?: number } }>("/wait/load", async (req, reply) => {
    if (!ws.connected) {
      return reply.code(503).send({ error: "Extension not connected" });
    }
    const { tabId, timeout } = req.body;
    if (!tabId) {
      return reply.code(400).send({ error: "tabId is required" });
    }
    return ws.sendCommand({ action: "wait:load", tabId, timeout });
  });

  app.post<{ Body: { tabId: number; timeout?: number; idleTime?: number } }>(
    "/wait/idle",
    async (req, reply) => {
      if (!ws.connected) {
        return reply.code(503).send({ error: "Extension not connected" });
      }
      const { tabId, timeout, idleTime } = req.body;
      if (!tabId) {
        return reply.code(400).send({ error: "tabId is required" });
      }
      return ws.sendCommand({ action: "wait:idle", tabId, timeout, idleTime });
    },
  );
}

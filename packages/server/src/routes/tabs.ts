import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";

export function registerTabsRoute(app: FastifyInstance, ws: WsHandler) {
  app.get("/tabs", async (_req, reply) => {
    if (!ws.connected) {
      return reply.code(503).send({ error: "Extension not connected" });
    }
    return ws.sendCommand({ action: "tabs:list" });
  });

  app.post<{ Body: { url?: string } }>("/tab/new", async (req, reply) => {
    if (!ws.connected) {
      return reply.code(503).send({ error: "Extension not connected" });
    }
    return ws.sendCommand({ action: "tab:new", url: req.body?.url });
  });

  app.post<{ Body: { tabId: number } }>("/tab/close", async (req, reply) => {
    if (!ws.connected) {
      return reply.code(503).send({ error: "Extension not connected" });
    }
    const { tabId } = req.body;
    if (!tabId) {
      return reply.code(400).send({ error: "tabId is required" });
    }
    return ws.sendCommand({ action: "tab:close", tabId });
  });

  app.post<{ Body: { tabId: number } }>("/tab/activate", async (req, reply) => {
    if (!ws.connected) {
      return reply.code(503).send({ error: "Extension not connected" });
    }
    const { tabId } = req.body;
    if (!tabId) {
      return reply.code(400).send({ error: "tabId is required" });
    }
    return ws.sendCommand({ action: "tab:activate", tabId });
  });
}

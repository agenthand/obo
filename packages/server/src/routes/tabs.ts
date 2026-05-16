import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";
import { sendError } from "./error-response.js";

export function registerTabsRoute(app: FastifyInstance, ws: WsHandler) {
  app.get("/tabs", async (_req, reply) => {
    if (!ws.connected) {
      return sendError(reply, 503, "EXTENSION_NOT_CONNECTED", "Extension not connected");
    }
    return ws.sendCommand({ action: "tabs:list" });
  });

  app.post<{ Body: { url?: string; groupTitle?: string } }>("/tab/new", async (req, reply) => {
    if (!ws.connected) {
      return sendError(reply, 503, "EXTENSION_NOT_CONNECTED", "Extension not connected");
    }
    return ws.sendCommand({
      action: "tab:new",
      url: req.body?.url,
      groupTitle: req.body?.groupTitle,
    });
  });

  app.post<{ Body: { tabId: number } }>("/tab/close", async (req, reply) => {
    if (!ws.connected) {
      return sendError(reply, 503, "EXTENSION_NOT_CONNECTED", "Extension not connected");
    }
    const { tabId } = req.body;
    if (!tabId) {
      return sendError(reply, 400, "TAB_ID_REQUIRED", "tabId is required");
    }
    return ws.sendCommand({ action: "tab:close", tabId });
  });

  app.post<{ Body: { tabId: number; groupTitle?: string } }>("/tab/activate", async (req, reply) => {
    if (!ws.connected) {
      return sendError(reply, 503, "EXTENSION_NOT_CONNECTED", "Extension not connected");
    }
    const { tabId } = req.body;
    if (!tabId) {
      return sendError(reply, 400, "TAB_ID_REQUIRED", "tabId is required");
    }
    return ws.sendCommand({ action: "tab:activate", tabId, groupTitle: req.body.groupTitle });
  });
}

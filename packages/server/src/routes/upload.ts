import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";

export function registerUploadRoute(app: FastifyInstance, ws: WsHandler) {
  app.post<{ Body: { tabId: number; files: string[]; ref?: string } }>(
    "/upload",
    async (req, reply) => {
      if (!ws.connected) {
        return reply.code(503).send({ error: "Extension not connected" });
      }
      const { tabId, files, ref } = req.body;
      if (!tabId) {
        return reply.code(400).send({ error: "tabId is required" });
      }
      if (!files || !Array.isArray(files) || files.length === 0) {
        return reply.code(400).send({ error: "files array is required" });
      }
      return ws.sendCommand({ action: "upload", tabId, files, ref });
    },
  );
}

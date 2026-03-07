import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";
import { sendError } from "./error-response.js";

export function registerUploadRoute(app: FastifyInstance, ws: WsHandler) {
  app.post<{ Body: { tabId: number; files: string[]; ref?: string } }>(
    "/upload",
    async (req, reply) => {
      if (!ws.connected) {
        return sendError(reply, 503, "EXTENSION_NOT_CONNECTED", "Extension not connected");
      }
      const { tabId, files, ref } = req.body;
      if (!tabId) {
        return sendError(reply, 400, "TAB_ID_REQUIRED", "tabId is required");
      }
      if (!files || !Array.isArray(files) || files.length === 0) {
        return sendError(reply, 400, "FILES_REQUIRED", "files array is required");
      }
      return ws.sendCommand({ action: "upload", tabId, files, ref });
    },
  );
}

import type { FastifyInstance } from "fastify";
import type { WsHandler } from "../ws-handler.js";

export function registerScreenshotRoute(app: FastifyInstance, ws: WsHandler) {
  app.get<{ Querystring: { tabId?: string; format?: string; quality?: string } }>(
    "/screenshot",
    async (req, reply) => {
      if (!ws.connected) {
        return reply.code(503).send({ error: "Extension not connected" });
      }

      const tabId = req.query.tabId ? parseInt(req.query.tabId, 10) : undefined;
      if (!tabId) {
        return reply.code(400).send({ error: "tabId query parameter is required" });
      }

      const format = (req.query.format === "jpeg" ? "jpeg" : "png") as
        | "png"
        | "jpeg";
      const quality = req.query.quality
        ? parseInt(req.query.quality, 10)
        : undefined;

      const base64 = (await ws.sendCommand({
        action: "screenshot",
        tabId,
        format,
        quality,
      })) as string;

      const buffer = Buffer.from(base64, "base64");
      reply
        .header("Content-Type", format === "jpeg" ? "image/jpeg" : "image/png")
        .send(buffer);
    },
  );
}

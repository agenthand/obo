import Fastify from "fastify";
import fastifyWebsocket from "@fastify/websocket";
import { WsHandler } from "./ws-handler.js";
import { registerStatusRoute } from "./routes/status.js";
import { registerTabsRoute } from "./routes/tabs.js";
import { registerScreenshotRoute } from "./routes/screenshot.js";
import { registerSnapshotRoute } from "./routes/snapshot.js";
import { registerNavigateRoute } from "./routes/navigate.js";
import { registerClickRoute } from "./routes/click.js";
import { registerTypeRoute } from "./routes/type.js";
import { registerScrollRoute } from "./routes/scroll.js";
import { registerEvaluateRoute } from "./routes/evaluate.js";
import { registerExtractRoute } from "./routes/extract.js";
import { registerUploadRoute } from "./routes/upload.js";
import { registerWaitRoute } from "./routes/wait.js";

export interface ServerOptions {
  port: number;
  host: string;
  token?: string;
  verbose?: boolean;
}

export async function createServer(options: ServerOptions) {
  const { port, host, token, verbose } = options;

  const app = Fastify({
    logger: verbose
      ? { level: "info" }
      : { level: "warn" },
  });

  await app.register(fastifyWebsocket);

  const wsHandler = new WsHandler();

  // Optional Bearer token auth
  if (token) {
    app.addHook("onRequest", async (request, reply) => {
      // Skip auth for WebSocket upgrade and status check
      if (request.url === "/ws" || request.url === "/status") return;

      const auth = request.headers.authorization;
      if (!auth || auth !== `Bearer ${token}`) {
        reply.code(401).send({ error: "Unauthorized" });
      }
    });
  }

  // WebSocket endpoint for extension
  app.register(async function (fastify) {
    fastify.get("/ws", { websocket: true }, (socket) => {
      wsHandler.handleConnection(socket);
    });
  });

  // REST routes
  registerStatusRoute(app, wsHandler);
  registerTabsRoute(app, wsHandler);
  registerScreenshotRoute(app, wsHandler);
  registerSnapshotRoute(app, wsHandler);
  registerNavigateRoute(app, wsHandler);
  registerClickRoute(app, wsHandler);
  registerTypeRoute(app, wsHandler);
  registerScrollRoute(app, wsHandler);
  registerEvaluateRoute(app, wsHandler);
  registerExtractRoute(app, wsHandler);
  registerUploadRoute(app, wsHandler);
  registerWaitRoute(app, wsHandler);

  await app.listen({ port, host });

  console.log(`[OBO] Server listening on http://${host}:${port}`);
  console.log(`[OBO] WebSocket endpoint: ws://${host}:${port}/ws`);
  if (token) {
    console.log("[OBO] Token auth enabled");
  }

  return app;
}

import { createServer } from "./server.js";

const port = parseInt(process.env.OBO_PORT || "3333", 10);
const host = process.env.OBO_HOST || "127.0.0.1";
const token = process.env.OBO_TOKEN || undefined;
const verbose = process.env.OBO_VERBOSE === "true";

createServer({ port, host, token, verbose }).catch((err) => {
  console.error("[OBO] Failed to start server:", err);
  process.exit(1);
});

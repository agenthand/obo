import type { FastifyReply } from "fastify";
import type { ErrorCode } from "@obo/shared";

export function sendError(
  reply: FastifyReply,
  statusCode: number,
  code: ErrorCode,
  message: string,
) {
  return reply.code(statusCode).send({
    error: message,
    code,
  });
}

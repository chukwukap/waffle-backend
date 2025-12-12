import fp from "fastify-plugin";
import type { FastifyRequest, FastifyReply } from "fastify";
import { verifyJwt, getDomain } from "../lib/auth.js";
import { UnauthorizedError } from "../lib/errors.js";
import { env } from "../config/env.js";

export default fp(async (fastify) => {
  // Add authenticate decorator
  fastify.decorate(
    "authenticate",
    async function (request: FastifyRequest, reply: FastifyReply) {
      const authHeader = request.headers.authorization;

      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throw new UnauthorizedError("Missing or invalid authorization header");
      }

      const token = authHeader.slice(7); // Remove "Bearer "

      try {
        const domain = getDomain(env.FRONTEND_URL);
        const payload = await verifyJwt(token, domain);

        // Attach user info to request
        request.user = {
          fid: payload.sub,
          username: payload.username,
        };
      } catch (err) {
        throw new UnauthorizedError("Invalid or expired token");
      }
    }
  );

  // Optional auth decorator (doesn't throw if no token)
  fastify.decorate(
    "optionalAuth",
    async function (request: FastifyRequest, reply: FastifyReply) {
      const authHeader = request.headers.authorization;

      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return; // No token, but that's okay
      }

      try {
        const domain = getDomain(env.FRONTEND_URL);
        const token = authHeader.slice(7);
        const payload = await verifyJwt(token, domain);

        request.user = {
          fid: payload.sub,
          username: payload.username,
        };
      } catch (err) {
        // Invalid token, but we don't throw
        request.log.warn({ err }, "Optional auth failed");
      }
    }
  );

  fastify.log.info("✅ Auth plugin registered");
});

declare module "fastify" {
  interface FastifyRequest {
    user?: {
      fid: number;
      username?: string;
    };
  }

  interface FastifyInstance {
    authenticate: (
      request: FastifyRequest,
      reply: FastifyReply
    ) => Promise<void>;
    optionalAuth: (
      request: FastifyRequest,
      reply: FastifyReply
    ) => Promise<void>;
  }
}

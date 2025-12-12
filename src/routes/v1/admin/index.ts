import type { FastifyInstance } from "fastify";

export default async function adminIndexRoute(fastify: FastifyInstance) {
  // This sets up the /v1/admin prefix
  fastify.log.info("✅ /v1/admin routes loaded");
}

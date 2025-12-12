import type { FastifyInstance } from "fastify";

export default async function v1Route(fastify: FastifyInstance) {
  // This file just sets up the /v1 prefix
  // Actual routes are in subdirectories (games, auth, etc.)
  fastify.log.info("✅ /v1 routes loaded");
}

import type { FastifyInstance } from "fastify";
import { z } from "zod";

export default async function waitlistRoute(fastify: FastifyInstance) {
  // GET /v1/waitlist/leaderboard
  fastify.get(
    "/leaderboard",
    {
      schema: {
        querystring: z.object({
          limit: z.coerce.number().int().min(1).max(100).optional(),
        }),
      },
    },
    async (request, reply) => {
      const { limit } = request.query as { limit?: number };
      const leaderboard = await fastify.waitlistService.getLeaderboard(limit);
      return leaderboard;
    }
  );
}

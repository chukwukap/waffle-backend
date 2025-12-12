import type { FastifyInstance } from "fastify";
import { z } from "zod";

export default async function leaderboardRoute(fastify: FastifyInstance) {
  // GET /v1/leaderboard/:gameId - Get game leaderboard
  fastify.get(
    "/:gameId",
    {
      schema: {
        params: z.object({
          gameId: z.coerce.number().int().positive(),
        }),
        querystring: z.object({
          limit: z.coerce.number().int().min(1).max(100).optional(),
        }),
      },
    },
    async (request, reply) => {
      const { gameId } = request.params as { gameId: number };
      const { limit } = request.query as { limit?: number };

      const leaderboard = await fastify.leaderboardService.getGameLeaderboard(
        gameId,
        limit
      );

      return leaderboard;
    }
  );
}

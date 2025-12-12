import type { FastifyInstance } from "fastify";
import { z } from "zod";

export default async function usersRoute(fastify: FastifyInstance) {
  // GET /v1/users/me - Get current user
  fastify.get(
    "/me",
    {
      schema: {
        response: {
          200: z.object({
            fid: z.number(),
            username: z.string().nullable(),
            pfpUrl: z.string().nullable(),
            wallet: z.string().nullable(),
            stats: z.object({
              totalGames: z.number(),
              totalWins: z.number(),
              totalEarnings: z.number(),
            }),
          }),
        },
      },
      onRequest: [fastify.authenticate],
    },
    async (request, reply) => {
      const { fid } = request.user!;

      // Get or create user
      const user = await fastify.userService.getOrCreateUser(
        fid,
        request.user?.username
      );

      // Get stats
      const stats = await fastify.userService.getUserStats(user.id);

      return {
        fid: user.fid,
        username: user.username,
        pfpUrl: user.pfpUrl,
        wallet: user.wallet,
        stats,
      };
    }
  );

  // GET /v1/users/:fid - Get user by FID
  fastify.get(
    "/:fid",
    {
      schema: {
        params: z.object({
          fid: z.coerce.number().int().positive(),
        }),
        response: {
          200: z.object({
            fid: z.number(),
            username: z.string().nullable(),
            pfpUrl: z.string().nullable(),
            stats: z.object({
              totalGames: z.number(),
              totalWins: z.number(),
              totalEarnings: z.number(),
            }),
          }),
        },
      },
    },
    async (request, reply) => {
      const { fid } = request.params as { fid: number };

      const user = await fastify.userService.getUserByFid(fid);
      const stats = await fastify.userService.getUserStats(user.id);

      return {
        fid: user.fid,
        username: user.username,
        pfpUrl: user.pfpUrl,
        stats,
      };
    }
  );
}

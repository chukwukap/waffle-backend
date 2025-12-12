import type { FastifyInstance } from "fastify";
import { z } from "zod";

const gameQuerySchema = z.object({
  status: z.enum(["SCHEDULED", "LIVE", "ENDED"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

const gameResponseSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string().nullable(),
  status: z.string(),
  startsAt: z.date(),
  endsAt: z.date().nullable(),
  entryFee: z.number(),
  prizePool: z.number(),
  coverUrl: z.string().nullable(),
  theme: z.string().nullable(),
  _count: z.object({
    tickets: z.number(),
    players: z.number(),
  }),
});

export default async function gamesRoute(fastify: FastifyInstance) {
  // GET /v1/games - List games
  fastify.get(
    "/",
    {
      schema: {
        querystring: gameQuerySchema,
        response: {
          200: z.array(gameResponseSchema),
        },
      },
      onRequest: [fastify.optionalAuth],
    },
    async (request, reply) => {
      const query = gameQuerySchema.parse(request.query);

      const games = await fastify.gameService.getGames({
        status: query.status,
        limit: query.limit,
      });

      return games;
    }
  );

  // GET /v1/games/:id - Get game details
  fastify.get(
    "/:id",
    {
      schema: {
        params: z.object({
          id: z.coerce.number().int().positive(),
        }),
      },
      onRequest: [fastify.optionalAuth],
    },
    async (request, reply) => {
      const { id } = request.params as { id: number };

      // Include questions only if game is LIVE and user has ticket
      let includeQuestions = false;
      if (request.user) {
        const user = await fastify.prisma.user.findUnique({
          where: { fid: request.user.fid },
        });

        if (user) {
          includeQuestions = await fastify.gameService.hasUserPurchasedTicket(
            id,
            user.id
          );
        }
      }

      const game = await fastify.gameService.getGameById(id, includeQuestions);

      return game;
    }
  );
}

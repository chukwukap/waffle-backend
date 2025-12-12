import type { FastifyInstance } from "fastify";
import { z } from "zod";

const createGameSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().optional(),
  startsAt: z.string().datetime(),
  entryFee: z.number().nonnegative(),
  coverUrl: z.string().url().optional(),
  theme: z.string().optional(),
});

const updateGameSchema = createGameSchema.partial();

export default async function adminGamesRoute(fastify: FastifyInstance) {
  // All admin routes require authentication
  const adminAuth = [fastify.authenticate];

  // POST /v1/admin/games - Create game
  fastify.post(
    "/",
    {
      schema: {
        body: createGameSchema,
      },
      onRequest: adminAuth,
    },
    async (request, reply) => {
      const body = createGameSchema.parse(request.body);

      const game = await fastify.adminService.createGame({
        ...body,
        startsAt: new Date(body.startsAt),
      });

      return game;
    }
  );

  // PUT /v1/admin/games/:id - Update game
  fastify.put(
    "/:id",
    {
      schema: {
        params: z.object({
          id: z.coerce.number().int().positive(),
        }),
        body: updateGameSchema,
      },
      onRequest: adminAuth,
    },
    async (request, reply) => {
      const { id } = request.params as { id: number };
      const body = updateGameSchema.parse(request.body);

      const game = await fastify.adminService.updateGame(id, {
        ...body,
        startsAt: body.startsAt ? new Date(body.startsAt) : undefined,
      });

      return game;
    }
  );

  // DELETE /v1/admin/games/:id - Delete game
  fastify.delete(
    "/:id",
    {
      schema: {
        params: z.object({
          id: z.coerce.number().int().positive(),
        }),
      },
      onRequest: adminAuth,
    },
    async (request, reply) => {
      const { id } = request.params as { id: number };
      await fastify.adminService.deleteGame(id);
      return { success: true };
    }
  );
}

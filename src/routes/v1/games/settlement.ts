import type { FastifyInstance } from "fastify";
import { z } from "zod";

export default async function settlementRoute(fastify: FastifyInstance) {
  // POST /v1/games/:id/settle - Settle a game (admin only)
  fastify.post(
    "/:id/settle",
    {
      schema: {
        params: z.object({
          id: z.coerce.number().int().positive(),
        }),
      },
      onRequest: [fastify.authenticate], // TODO: Add admin check
    },
    async (request, reply) => {
      const { id: gameId } = request.params as { id: number };

      const result = await fastify.settlementService.settleGame(gameId);
      return result;
    }
  );

  // GET /v1/games/:id/proof - Get merkle proof for prize claim
  fastify.get(
    "/:id/proof",
    {
      schema: {
        params: z.object({
          id: z.coerce.number().int().positive(),
        }),
      },
      onRequest: [fastify.authenticate],
    },
    async (request, reply) => {
      const { id: gameId } = request.params as { id: number };
      const user = await fastify.userService.getOrCreateUser(request.user!.fid);

      const proof = await fastify.settlementService.getProof(gameId, user.id);
      return proof;
    }
  );

  // POST /v1/games/:id/refund - Process refunds for cancelled game
  fastify.post(
    "/:id/refund",
    {
      schema: {
        params: z.object({
          id: z.coerce.number().int().positive(),
        }),
      },
      onRequest: [fastify.authenticate], // TODO: Add admin check
    },
    async (request, reply) => {
      const { id: gameId } = request.params as { id: number };

      const result = await fastify.settlementService.processRefunds(gameId);
      return result;
    }
  );

  // GET /v1/games/:id/winners - Get winners for a settled game
  fastify.get(
    "/:id/winners",
    {
      schema: {
        params: z.object({
          id: z.coerce.number().int().positive(),
        }),
      },
    },
    async (request, reply) => {
      const { id: gameId } = request.params as { id: number };

      const winners = await fastify.settlementService.calculatePrizes(gameId);
      return winners;
    }
  );
}

import type { FastifyInstance } from "fastify";
import { z } from "zod";

const purchaseTicketSchema = z.object({
  gameId: z.number().int().positive(),
  txHash: z.string().optional().nullable(),
});

export default async function ticketRoute(fastify: FastifyInstance) {
  // POST /v1/games/:id/ticket - Purchase ticket
  fastify.post(
    "/:id/ticket",
    {
      schema: {
        params: z.object({
          id: z.coerce.number().int().positive(),
        }),
        body: purchaseTicketSchema,
        response: {
          200: z.object({
            id: z.number(),
            gameId: z.number(),
            tier: z.number(),
            paidAmount: z.number(),
            status: z.string(),
            createdAt: z.date(),
          }),
        },
      },
      onRequest: [fastify.authenticate],
    },
    async (request, reply) => {
      const { id: gameId } = request.params as { id: number };
      const body = purchaseTicketSchema.parse(request.body);
      const { fid } = request.user!;

      // Get or create user
      const user = await fastify.userService.getOrCreateUser(fid);

      // Purchase ticket
      const ticket = await fastify.ticketService.purchaseTicket({
        userId: user.id,
        gameId,
        txHash: body.txHash,
      });

      return ticket;
    }
  );

  // GET /v1/games/:id/ticket - Get user's ticket
  fastify.get(
    "/:id/ticket",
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
      const { fid } = request.user!;

      const user = await fastify.userService.getOrCreateUser(fid);
      const ticket = await fastify.ticketService.getUserTicket(user.id, gameId);

      if (!ticket) {
        return reply.code(404).send({ error: "Ticket not found" });
      }

      return ticket;
    }
  );
}

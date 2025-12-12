import type { FastifyInstance } from "fastify";
import { z } from "zod";

const postMessageSchema = z.object({
  content: z.string().min(1).max(500),
});

export default async function chatRoute(fastify: FastifyInstance) {
  // GET /v1/chat/:gameId - Get chat messages
  fastify.get(
    "/ :gameId",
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

      const messages = await fastify.chatService.getMessages(gameId, limit);
      return messages;
    }
  );

  // POST /v1/chat/:gameId - Post chat message
  fastify.post(
    "/:gameId",
    {
      schema: {
        params: z.object({
          gameId: z.coerce.number().int().positive(),
        }),
        body: postMessageSchema,
      },
      onRequest: [fastify.authenticate],
    },
    async (request, reply) => {
      const { gameId } = request.params as { gameId: number };
      const { content } = postMessageSchema.parse(request.body);
      const { fid } = request.user!;

      const user = await fastify.userService.getOrCreateUser(fid);

      const message = await fastify.chatService.postMessage({
        userId: user.id,
        gameId,
        content,
      });

      // Broadcast via Socket.IO
      fastify.io.to(`game:${gameId}`).emit("chat_message", message);

      return message;
    }
  );
}

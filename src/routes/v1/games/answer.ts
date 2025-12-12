import type { FastifyInstance } from "fastify";
import { z } from "zod";

const submitAnswerSchema = z.object({
  questionId: z.number().int().positive(),
  selectedIndex: z.number().int().min(0).max(3),
  timeTakenMs: z.number().int().nonnegative(),
});

export default async function answerRoute(fastify: FastifyInstance) {
  // POST /v1/games/:id/answer - Submit an answer
  fastify.post(
    "/:id/answer",
    {
      schema: {
        params: z.object({
          id: z.coerce.number().int().positive(),
        }),
        body: submitAnswerSchema,
        response: {
          200: z.object({
            accepted: z.boolean(),
            pointsEarned: z.number(),
            isCorrect: z.boolean(),
            newScore: z.number(),
            rank: z.number(),
          }),
        },
      },
      onRequest: [fastify.authenticate],
    },
    async (request, reply) => {
      const { id: gameId } = request.params as { id: number };
      const body = submitAnswerSchema.parse(request.body);
      const { fid } = request.user!;

      const user = await fastify.userService.getOrCreateUser(fid);

      const result = await fastify.answerService.submitAnswer({
        userId: user.id,
        gameId,
        questionId: body.questionId,
        selectedIndex: body.selectedIndex,
        timeTakenMs: body.timeTakenMs,
      });

      return result;
    }
  );
}

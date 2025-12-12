import type { FastifyInstance } from "fastify";
import { z } from "zod";

const bulkImportSchema = z.object({
  gameId: z.number().int().positive(),
  questions: z.array(
    z.object({
      content: z.string(),
      options: z.array(z.string()).min(2).max(4),
      correctIndex: z.number().int().min(0).max(3),
      durationSec: z.number().int().positive(),
      roundIndex: z.number().int().nonnegative(),
      order: z.number().int().nonnegative(),
    })
  ),
});

export default async function adminQuestionsRoute(fastify: FastifyInstance) {
  // POST /v1/admin/questions/bulk-import
  fastify.post(
    "/bulk-import",
    {
      schema: {
        body: bulkImportSchema,
      },
      onRequest: [fastify.authenticate],
    },
    async (request, reply) => {
      const body = bulkImportSchema.parse(request.body);

      const result = await fastify.adminService.bulkImportQuestions(
        body.gameId,
        body.questions
      );

      return { success: true, count: result.count };
    }
  );
}

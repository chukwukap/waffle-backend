import type { FastifyInstance } from "fastify";
import { z } from "zod";

const updateProfileSchema = z.object({
  username: z.string().min(1).max(30).optional(),
  wallet: z.string().optional(),
});

export default async function profileRoute(fastify: FastifyInstance) {
  // PATCH /v1/profile - Update profile
  fastify.patch(
    "/",
    {
      schema: {
        body: updateProfileSchema,
      },
      onRequest: [fastify.authenticate],
    },
    async (request, reply) => {
      const body = updateProfileSchema.parse(request.body);
      const { fid } = request.user!;

      const user = await fastify.prisma.user.update({
        where: { fid },
        data: body,
      });

      return user;
    }
  );
}

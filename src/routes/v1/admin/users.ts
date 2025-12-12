import type { FastifyInstance } from "fastify";
import { z } from "zod";

export default async function adminUsersRoute(fastify: FastifyInstance) {
  // GET /v1/admin/users - List users
  fastify.get(
    "/",
    {
      schema: {
        querystring: z.object({
          status: z.string().optional(),
          limit: z.coerce.number().int().min(1).max(1000).optional(),
        }),
      },
      onRequest: [fastify.authenticate],
    },
    async (request, reply) => {
      const { status, limit } = request.query as {
        status?: string;
        limit?: number;
      };

      const users = await fastify.adminService.getUsers({ status, limit });
      return users;
    }
  );
}

import type { FastifyInstance } from "fastify";
import { z } from "zod";

const acceptInviteSchema = z.object({
  code: z.string(),
});

export default async function inviteRoute(fastify: FastifyInstance) {
  // POST /v1/invites - Create invite
  fastify.post(
    "/",
    {
      onRequest: [fastify.authenticate],
    },
    async (request, reply) => {
      const { fid } = request.user!;
      const user = await fastify.userService.getOrCreateUser(fid);

      const invite = await fastify.inviteService.createInvite(user.id);
      return invite;
    }
  );

  // POST /v1/invites/accept - Accept invite
  fastify.post(
    "/accept",
    {
      schema: {
        body: acceptInviteSchema,
      },
      onRequest: [fastify.authenticate],
    },
    async (request, reply) => {
      const { code } = acceptInviteSchema.parse(request.body);
      const { fid } = request.user!;

      const user = await fastify.userService.getOrCreateUser(fid);
      const invite = await fastify.inviteService.acceptInvite(code, user.id);

      return { success: true, invite };
    }
  );

  // GET /v1/invites - Get user's invites
  fastify.get(
    "/",
    {
      onRequest: [fastify.authenticate],
    },
    async (request, reply) => {
      const { fid } = request.user!;
      const user = await fastify.userService.getOrCreateUser(fid);

      const invites = await fastify.inviteService.getUserInvites(user.id);
      return invites;
    }
  );
}

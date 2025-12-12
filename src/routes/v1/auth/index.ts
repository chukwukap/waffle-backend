import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { verifyJwt, getDomain } from "#lib/auth";
import { env } from "#config/env";

const authVerifySchema = z.object({
  token: z.string().min(1),
});

export default async function authRoute(fastify: FastifyInstance) {
  // POST /v1/auth/verify - Verify Farcaster Quick Auth token
  fastify.post(
    "/verify",
    {
      schema: {
        body: authVerifySchema,
        response: {
          200: z.object({
            fid: z.number(),
            username: z.string().optional(),
          }),
        },
      },
    },
    async (request, reply) => {
      const { token } = authVerifySchema.parse(request.body);

      const domain = getDomain(env.FRONTEND_URL);
      const payload = await verifyJwt(token, domain);

      return {
        fid: payload.sub,
        username: payload.username,
      };
    }
  );
}

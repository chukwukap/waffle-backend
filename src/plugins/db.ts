import fp from "fastify-plugin";
import type { FastifyInstance } from "fastify";
import fastifyPostgres from "@fastify/postgres";

export default fp(async (fastify: FastifyInstance) => {
  await fastify.register(fastifyPostgres, {
    connectionString: process.env.DATABASE_URL,
  });

  fastify.addHook("onClose", async (server) => {
    await server.pg.pool.end();
  });
});

declare module "fastify" {
  interface FastifyInstance {
    pg: import("@fastify/postgres").PostgresDb;
  }
}

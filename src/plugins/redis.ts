import fp from "fastify-plugin";
import Redis from "ioredis";
import { env } from "../config/env.js";

export default fp(async (fastify) => {
  const redis = new Redis({
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    retryStrategy(times: number) {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
    lazyConnect: false,
  });

  redis.on("connect", () => {
    fastify.log.info("✅ Redis connected");
  });

  redis.on("error", (err: Error) => {
    fastify.log.error({ err }, "Redis error");
  });

  // Decorate fastify instance
  fastify.decorate("redis", redis);

  // Graceful shutdown
  fastify.addHook("onClose", async (instance) => {
    await instance.redis.quit();
    instance.log.info("Redis disconnected");
  });
});

declare module "fastify" {
  interface FastifyInstance {
    redis: Redis;
  }
}

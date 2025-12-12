import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";
import autoload from "@fastify/autoload";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

// Plugins
import dbPlugin from "./plugins/db.js";
import redisPlugin from "./plugins/redis.js";
import corsPlugin from "./plugins/cors.js";
import authPlugin from "./plugins/auth.js";
import socketioPlugin from "./plugins/socketio.js";

// Config
import { env } from "./config/env.js";
import { AppError } from "./lib/errors.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Build Fastify application with all plugins
 */
export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      transport:
        env.NODE_ENV === "development"
          ? {
              target: "pino-pretty",
              options: {
                translateTime: "HH:MM:ss Z",
                ignore: "pid,hostname",
              },
            }
          : undefined,
    },
  }).withTypeProvider<ZodTypeProvider>();

  // Set validators
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  // Register core plugins in order
  await app.register(dbPlugin);
  await app.register(redisPlugin);
  await app.register(corsPlugin);
  await app.register(authPlugin);
  await app.register(socketioPlugin);

  // Register services
  const servicesPlugin = await import("./plugins/services.js");
  await app.register(servicesPlugin.default);

  // Auto-load routes
  await app.register(autoload, {
    dir: join(__dirname, "routes"),
    options: { prefix: "/" },
  });

  // Global error handler
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({
        error: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      });
    }

    // Zod validation errors
    if (
      typeof error === "object" &&
      error !== null &&
      "validation" in error &&
      error.validation
    ) {
      return reply.code(400).send({
        error: "VALIDATION_ERROR",
        message: "Invalid request data",
        details: error.validation,
      });
    }

    // Log unexpected errors
    request.log.error(error);

    return reply.code(500).send({
      error: "INTERNAL_ERROR",
      message:
        env.NODE_ENV === "development" && error instanceof Error
          ? error.message
          : "Internal server error",
    });
  });

  // Health check (not auto-loaded to avoid prefix)
  app.get("/health", async () => {
    return {
      status: "ok",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    };
  });

  return app;
}

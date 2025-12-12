import type { FastifyInstance } from "fastify";
import { GameOrchestrator } from "./game-loop.js";

/**
 * Start the game orchestrator with dependencies from Fastify instance
 */
export function startOrchestrator(app: FastifyInstance) {
  const orchestrator = new GameOrchestrator(
    app.io,
    app.log,
    app.prisma,
    app.redis
  );
  orchestrator.start();

  // Graceful shutdown
  process.on("SIGTERM", () => {
    app.log.info("SIGTERM received, stopping orchestrator...");
    orchestrator.stop();
  });

  return orchestrator;
}

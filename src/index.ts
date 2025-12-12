import "dotenv/config";
import { buildApp } from "./app.js";
import { env } from "./config/env.js";
import { startOrchestrator } from "./orchestrator/index.js";

async function start() {
  try {
    // Build app
    const app = await buildApp();

    // Start server
    await app.listen({ port: env.PORT, host: env.HOST });

    app.log.info(`🚀 Server listening on ${env.HOST}:${env.PORT}`);
    app.log.info(`🔌 Socket.io ready for connections`);
    app.log.info(`📝 Environment: ${env.NODE_ENV}`);

    // Start game orchestrator
    startOrchestrator(app);
    app.log.info("🎮 Game Orchestrator started");

    // Graceful shutdown
    const signals = ["SIGINT", "SIGTERM"];
    signals.forEach((signal) => {
      process.on(signal, async () => {
        app.log.info(`Received ${signal}, closing server...`);
        await app.close();
        process.exit(0);
      });
    });
  } catch (err) {
    console.error("Failed to start server:", err);
    process.exit(1);
  }
}

start();

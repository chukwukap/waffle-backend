import fp from "fastify-plugin";
import { Server as SocketIOServer } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { createClient } from "redis";
import { env } from "../config/env.js";
import { verifyJwt, getDomain } from "../lib/auth.js";

export default fp(async (fastify) => {
  const io = new SocketIOServer(fastify.server, {
    cors: {
      origin: env.FRONTEND_URL,
      credentials: true,
    },
    path: "/socket.io",
  });

  // Redis adapter for horizontal scaling
  if (env.REDIS_HOST) {
    const pubClient = createClient({
      url: `redis://${env.REDIS_HOST}:${env.REDIS_PORT}`,
    });
    const subClient = pubClient.duplicate();

    await Promise.all([pubClient.connect(), subClient.connect()]);
    io.adapter(createAdapter(pubClient, subClient));

    fastify.log.info("✅ Socket.io Redis adapter connected");
  }

  // Authentication middleware
  io.use(async (socket, next) => {
    const token = socket.handshake.auth.token;

    if (!token) {
      return next(new Error("Authentication required"));
    }

    try {
      const domain = getDomain(env.FRONTEND_URL);
      const payload = await verifyJwt(token, domain);
      socket.data.user = { fid: payload.sub, username: payload.username };
      next();
    } catch (err) {
      next(new Error("Invalid token"));
    }
  });

  // Connection handler
  io.on("connection", (socket) => {
    const user = socket.data.user;
    fastify.log.info(`Socket connected: ${socket.id} (fid: ${user?.fid})`);

    socket.on("join_game", (gameId: number) => {
      socket.join(`game:${gameId}`);
      fastify.log.debug({ gameId, userId: user?.fid }, "User joined game room");
    });

    socket.on("leave_game", (gameId: number) => {
      socket.leave(`game:${gameId}`);
      fastify.log.debug({ gameId, userId: user?.fid }, "User left game room");
    });

    socket.on("disconnect", () => {
      fastify.log.info(`Socket disconnected: ${socket.id}`);
    });
  });

  // Decorate fastify instance
  fastify.decorate("io", io);

  fastify.log.info("✅ Socket.io server registered");
});

declare module "fastify" {
  interface FastifyInstance {
    io: SocketIOServer;
  }
}

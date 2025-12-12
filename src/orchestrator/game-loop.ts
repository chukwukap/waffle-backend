import type { Server as SocketIOServer } from "socket.io";
import type { PrismaClient } from "../../prisma/generated/client.js";
import type { Redis } from "ioredis";
import type { FastifyBaseLogger } from "fastify";
import { CONSTANTS } from "../config/constants.js";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface ActiveGame {
  id: number;
  status: "starting" | "live";
}

/**
 * GameOrchestrator - Manages the lifecycle of live games
 * - Polls for scheduled games
 * - Broadcasts questions at precise intervals
 * - Manages game state transitions
 */
export class GameOrchestrator {
  private checkInterval?: NodeJS.Timeout;
  private activeGames: Map<number, ActiveGame> = new Map();

  constructor(
    private io: SocketIOServer,
    private logger: FastifyBaseLogger,
    private prisma: PrismaClient,
    private redis: Redis
  ) {}

  /**
   * Start the orchestrator loop
   */
  start() {
    this.logger.info("🎮 Game Orchestrator started");

    // Check for scheduled games periodically
    this.checkInterval = setInterval(() => {
      this.checkForScheduledGames();
    }, CONSTANTS.GAME_CHECK_INTERVAL_MS);

    // Run immediately on start
    this.checkForScheduledGames();
  }

  /**
   * Stop the orchestrator
   */
  stop() {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
    }
  }

  /**
   * Check database for games that should start
   */
  private async checkForScheduledGames() {
    try {
      const now = new Date();

      const gamesToStart = await this.prisma.game.findMany({
        where: {
          status: "SCHEDULED",
          startsAt: { lte: now },
        },
        include: {
          questions: {
            orderBy: [{ roundIndex: "asc" }, { order: "asc" }],
          },
        },
      });

      for (const game of gamesToStart) {
        if (!this.activeGames.has(game.id)) {
          this.logger.info(`🟢 Starting game ${game.id}: ${game.title}`);
          this.startGame(game.id);
        }
      }
    } catch (error) {
      this.logger.error({ err: error }, "Error checking for scheduled games");
    }
  }

  /**
   * Start a game - run the entire game loop
   */
  private async startGame(gameId: number) {
    try {
      this.activeGames.set(gameId, { id: gameId, status: "starting" });

      // 1. Update game status to LIVE
      const game = await this.prisma.game.update({
        where: { id: gameId },
        data: { status: "LIVE" },
        include: {
          questions: {
            orderBy: [{ roundIndex: "asc" }, { order: "asc" }],
          },
        },
      });

      // 2. Notify players game is starting
      this.io.to(`game:${gameId}`).emit("game_state", {
        status: "STARTING",
        countdown: 5,
        gameId,
        title: game.title,
      });

      this.logger.info(`⏳ Game ${gameId} countdown: 5 seconds`);
      await sleep(5000);

      // 3. Update active game status
      this.activeGames.set(gameId, { id: gameId, status: "live" });

      // 4. Run question loop
      await this.runQuestionLoop(gameId, game.questions);

      // 5. End game
      await this.endGame(gameId);
    } catch (error) {
      this.logger.error(
        { err: error, gameId },
        `Error starting game ${gameId}`
      );
      this.activeGames.delete(gameId);
    }
  }

  /**
   * Run through all questions in sequence
   */
  private async runQuestionLoop(
    gameId: number,
    questions: Array<{
      id: number;
      content: string;
      options: string[];
      correctIndex: number;
      durationSec: number;
      roundIndex: number;
    }>
  ) {
    for (let i = 0; i < questions.length; i++) {
      const question = questions[i];
      const isNewRound =
        i > 0 && question.roundIndex !== questions[i - 1].roundIndex;

      // Show round transition if needed
      if (isNewRound) {
        this.io.to(`game:${gameId}`).emit("round_transition", {
          round: question.roundIndex,
          message: `Round ${question.roundIndex}`,
        });
        await sleep(3000);
      }

      this.logger.info(
        `📝 Game ${gameId} - Question ${i + 1}/${questions.length}`
      );

      // Broadcast question start
      const expiresAt = Date.now() + question.durationSec * 1000;

      this.io.to(`game:${gameId}`).emit("question", {
        id: question.id,
        text: question.content,
        options: question.options,
        timeLimit: question.durationSec,
        questionNumber: i + 1,
        totalQuestions: questions.length,
        expiresAt,
      });

      // Store active question window in Redis for answer validation
      await this.redis.set(
        `game:${gameId}:active`,
        JSON.stringify({
          questionId: question.id,
          expiresAt,
        }),
        "EX",
        60 // Expire after 60 seconds
      );

      // Wait for question duration
      await sleep(question.durationSec * 1000);

      // Broadcast question end with correct answer
      this.io.to(`game:${gameId}`).emit("question_end", {
        questionId: question.id,
        correctIndex: question.correctIndex,
      });

      this.logger.info(`✅ Game ${gameId} - Question ${i + 1} ended`);

      // Get and broadcast current leaderboard
      const leaderboard = await this.getLeaderboard(gameId);
      this.io.to(`game:${gameId}`).emit("leaderboard", {
        gameId,
        rankings: leaderboard,
      });

      // Buffer between questions
      await sleep(3000);
    }
  }

  /**
   * End a game and calculate final rankings
   */
  private async endGame(gameId: number) {
    try {
      this.logger.info(`🏁 Ending game ${gameId}`);

      // Calculate final rankings
      const finalRankings = await this.calculateFinalRankings(gameId);

      // Update game status
      await this.prisma.game.update({
        where: { id: gameId },
        data: { status: "ENDED" },
      });

      // Broadcast game end
      this.io.to(`game:${gameId}`).emit("game_end", {
        gameId,
        rankings: finalRankings,
        status: "ENDED",
      });

      // Clean up
      this.activeGames.delete(gameId);
      await this.redis.del(`game:${gameId}:active`);

      this.logger.info(`✅ Game ${gameId} ended successfully`);
    } catch (error) {
      this.logger.error({ err: error, gameId }, `Error ending game ${gameId}`);
    }
  }

  /**
   * Get current leaderboard for a game
   */
  private async getLeaderboard(gameId: number) {
    const topPlayers = await this.prisma.gamePlayer.findMany({
      where: { gameId },
      orderBy: { score: "desc" },
      take: 100,
      include: {
        user: {
          select: { fid: true, username: true, pfpUrl: true },
        },
      },
    });

    return topPlayers.map((player, index) => ({
      rank: index + 1,
      fid: player.user.fid,
      username: player.user.username,
      pfpUrl: player.user.pfpUrl,
      score: player.score,
    }));
  }

  /**
   * Calculate final rankings and update database
   */
  private async calculateFinalRankings(gameId: number) {
    const players = await this.prisma.gamePlayer.findMany({
      where: { gameId },
      orderBy: { score: "desc" },
      include: {
        user: {
          select: { fid: true, username: true, pfpUrl: true },
        },
      },
    });

    // Update ranks in database
    for (let i = 0; i < players.length; i++) {
      await this.prisma.gamePlayer.update({
        where: { id: players[i].id },
        data: { rank: i + 1 },
      });
    }

    return players.map((player, index) => ({
      rank: index + 1,
      fid: player.user.fid,
      username: player.user.username,
      pfpUrl: player.user.pfpUrl,
      score: player.score,
    }));
  }
}

/**
 * Start the orchestrator
 */
export function startOrchestrator(io: SocketIOServer) {
  const orchestrator = new GameOrchestrator(io);
  orchestrator.start();

  // Graceful shutdown
  process.on("SIGTERM", () => {
    this.logger.info("SIGTERM received, stopping orchestrator...");
    orchestrator.stop();
  });

  return orchestrator;
}

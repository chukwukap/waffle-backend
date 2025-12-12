import type { PrismaClient } from "../../prisma/generated/client.js";
import type { Redis } from "ioredis";
import { NotFoundError } from "../lib/errors.js";

export interface GameFilters {
  status?: "SCHEDULED" | "LIVE" | "ENDED";
  limit?: number;
}

export class GameService {
  constructor(private prisma: PrismaClient, private redis: Redis) {}

  /**
   * Get active games with optional filters
   */
  async getGames(filters: GameFilters = {}) {
    const { status, limit = 20 } = filters;

    return this.prisma.game.findMany({
      where: status ? { status } : {},
      orderBy: { startsAt: "desc" },
      take: Math.min(limit, 100),
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        startsAt: true,
        endsAt: true,
        entryFee: true,
        prizePool: true,
        coverUrl: true,
        theme: true,
        _count: {
          select: {
            tickets: true,
            players: true,
          },
        },
      },
    });
  }

  /**
   * Get a single game by ID
   */
  async getGameById(gameId: number, includeQuestions = false) {
    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
      include: {
        questions: includeQuestions
          ? {
              orderBy: [{ roundIndex: "asc" }, { order: "asc" }],
              select: {
                id: true,
                content: true,
                options: true,
                durationSec: true,
                roundIndex: true,
                order: true,
                mediaUrl: true,
                soundUrl: true,
                // Exclude correctIndex for security
              },
            }
          : false,
        _count: {
          select: {
            tickets: true,
            players: true,
          },
        },
      },
    });

    if (!game) {
      throw new NotFoundError("Game");
    }

    return game;
  }

  /**
   * Check if user has purchased ticket for game
   */
  async hasUserPurchasedTicket(
    gameId: number,
    userId: number
  ): Promise<boolean> {
    const ticket = await this.prisma.ticket.findFirst({
      where: {
        gameId,
        userId,
        status: "PAID",
      },
    });

    return !!ticket;
  }
}

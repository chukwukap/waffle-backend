import type { PrismaClient } from "../../prisma/generated/client.js";

export class ChatService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Get chat messages for a game
   */
  async getMessages(gameId: number, limit = 50) {
    return this.prisma.chat.findMany({
      where: { gameId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        user: {
          select: { fid: true, username: true, pfpUrl: true },
        },
      },
    });
  }

  /**
   * Post a chat message
   */
  async postMessage(input: {
    userId: number;
    gameId: number;
    content: string;
  }) {
    return this.prisma.chat.create({
      data: {
        userId: input.userId,
        gameId: input.gameId,
        message: input.content,
      },
      include: {
        user: {
          select: { fid: true, username: true, pfpUrl: true },
        },
      },
    });
  }
}

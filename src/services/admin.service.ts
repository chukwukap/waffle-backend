import type { PrismaClient } from "../../prisma/generated/client.js";
import { NotFoundError } from "#lib/errors";

export class AdminService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create a new game
   */
  async createGame(data: {
    title: string;
    description?: string;
    startsAt: Date;
    entryFee: number;
    coverUrl?: string;
    theme?: string;
  }) {
    return this.prisma.game.create({ data });
  }

  /**
   * Update game
   */
  async updateGame(id: number, data: any) {
    return this.prisma.game.update({
      where: { id },
      data,
    });
  }

  /**
   * Delete game
   */
  async deleteGame(id: number) {
    return this.prisma.game.delete({
      where: { id },
    });
  }

  /**
   * Bulk import questions
   */
  async bulkImportQuestions(
    gameId: number,
    questions: Array<{
      content: string;
      options: string[];
      correctIndex: number;
      durationSec: number;
      roundIndex: number;
      order: number;
    }>
  ) {
    return this.prisma.question.createMany({
      data: questions.map((q) => ({
        ...q,
        gameId,
      })),
    });
  }

  /**
   * Get all users
   */
  async getUsers(filters?: { status?: string; limit?: number }) {
    return this.prisma.user.findMany({
      where: filters?.status ? { status: filters.status as any } : {},
      take: filters?.limit || 100,
      orderBy: { createdAt: "desc" },
    });
  }
}

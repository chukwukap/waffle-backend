import type { PrismaClient } from "../../prisma/generated/client.js";
import { NotFoundError } from "../lib/errors.js";

export class UserService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Get or create user from Farcaster FID
   */
  async getOrCreateUser(fid: number, username?: string, pfpUrl?: string) {
    let user = await this.prisma.user.findUnique({
      where: { fid },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          fid,
          username,
          pfpUrl,
        },
      });
    } else if (username && user.username !== username) {
      // Update username if changed
      user = await this.prisma.user.update({
        where: { fid },
        data: { username, pfpUrl },
      });
    }

    return user;
  }

  /**
   * Get user by FID
   */
  async getUserByFid(fid: number) {
    const user = await this.prisma.user.findUnique({
      where: { fid },
      include: {
        _count: {
          select: {
            tickets: true,
            gamePlayers: true,
            invitesSent: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundError("User");
    }

    return user;
  }

  /**
   * Get user stats
   */
  async getUserStats(userId: number) {
    const [totalGames, totalWins, totalEarnings] = await Promise.all([
      this.prisma.gamePlayer.count({
        where: { userId },
      }),
      this.prisma.gamePlayer.count({
        where: { userId, rank: 1 },
      }),
      this.prisma.gamePlayer.aggregate({
        where: { userId },
        _sum: { winnings: true },
      }),
    ]);

    return {
      totalGames,
      totalWins,
      totalEarnings: totalEarnings._sum.winnings || 0,
    };
  }
}

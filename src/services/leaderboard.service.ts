import type { PrismaClient } from "../../prisma/generated/client.js";

export class LeaderboardService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Get game leaderboard
   */
  async getGameLeaderboard(gameId: number, limit = 100) {
    const players = await this.prisma.gamePlayer.findMany({
      where: { gameId },
      orderBy: { score: "desc" },
      take: limit,
      include: {
        user: {
          select: { fid: true, username: true, pfpUrl: true },
        },
      },
    });

    return players.map((player, index) => ({
      rank: index + 1,
      fid: player.user.fid,
      username: player.user.username,
      pfpUrl: player.user.pfpUrl,
      score: player.score,
      winnings: player.winnings || 0,
    }));
  }

  /**
   * Get user rank in game
   */
  async getUserRank(gameId: number, userId: number) {
    const player = await this.prisma.gamePlayer.findUnique({
      where: {
        userId_gameId: { userId, gameId },
      },
      select: { score: true },
    });

    if (!player) {
      return null;
    }

    const rank = await this.prisma.gamePlayer.count({
      where: {
        gameId,
        score: { gt: player.score },
      },
    });

    return rank + 1;
  }
}

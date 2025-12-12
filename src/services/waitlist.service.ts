import type { PrismaClient } from "../../prisma/generated/client.js";

export class WaitlistService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Get waitlist leaderboard
   */
  async getLeaderboard(limit = 100) {
    return this.prisma.user.findMany({
      where: { status: "WAITLIST" },
      orderBy: { waitlistPoints: "desc" },
      take: limit,
      select: {
        fid: true,
        username: true,
        pfpUrl: true,
        waitlistPoints: true,
      },
    });
  }

  /**
   * Update waitlist points
   */
  async updatePoints(userId: number, points: number) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        waitlistPoints: { increment: points },
      },
    });
  }
}

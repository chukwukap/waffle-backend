import type { PrismaClient } from "../../prisma/generated/client.js";
import { BadRequestError, NotFoundError } from "#lib/errors";

export class InviteService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create an invite
   */
  async createInvite(fromUserId: number) {
    // Check if user has invites remaining (implement invite quota logic)
    const invite = await this.prisma.invite.create({
      data: {
        fromUserId,
        code: this.generateInviteCode(),
        status: "PENDING",
      },
    });

    return invite;
  }

  /**
   * Accept an invite
   */
  async acceptInvite(code: string, toUserId: number) {
    const invite = await this.prisma.invite.findUnique({
      where: { code },
    });

    if (!invite) {
      throw new NotFoundError("Invite");
    }

    if (invite.status !== "PENDING") {
      throw new BadRequestError("Invite already used");
    }

    // Update invite and user status
    await this.prisma.$transaction([
      this.prisma.invite.update({
        where: { code },
        data: {
          toUserId,
          status: "ACCEPTED",
          acceptedAt: new Date(),
        },
      }),
      this.prisma.user.update({
        where: { id: toUserId },
        data: { status: "ACTIVE" },
      }),
    ]);

    return invite;
  }

  /**
   * Get user's invites
   */
  async getUserInvites(userId: number) {
    return this.prisma.invite.findMany({
      where: { fromUserId: userId },
      include: {
        toUser: {
          select: { fid: true, username: true, pfpUrl: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  private generateInviteCode(): string {
    return Math.random().toString(36).substr(2, 8).toUpperCase();
  }
}

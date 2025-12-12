import type { PrismaClient } from "../../prisma/generated/client.js";
import type { Redis } from "ioredis";
import { BadRequestError, NotFoundError, ConflictError } from "#lib/errors";
import { BlockchainService } from "./blockchain.service.js";

export class TicketService {
  private blockchain: BlockchainService;

  constructor(private prisma: PrismaClient, private redis: Redis) {
    this.blockchain = new BlockchainService();
  }

  /**
   * Purchase a ticket for a game
   */
  async purchaseTicket(input: {
    userId: number;
    gameId: number;
    txHash?: string | null;
  }) {
    const { userId, gameId, txHash } = input;

    // Find game
    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
      select: { id: true, entryFee: true, status: true },
    });

    if (!game) {
      throw new NotFoundError("Game");
    }

    // Check if user already has a ticket for this game
    const existingTicket = await this.prisma.ticket.findFirst({
      where: {
        userId,
        gameId,
        status: "PAID",
      },
    });

    if (existingTicket) {
      // Idempotent: return existing ticket
      return existingTicket;
    }

    // If txHash provided, verify the blockchain transaction
    if (txHash) {
      // Check if this txHash was already used
      const usedTx = await this.prisma.ticket.findFirst({
        where: { txHash },
      });

      if (usedTx && (usedTx.userId !== userId || usedTx.gameId !== gameId)) {
        throw new ConflictError("Transaction hash already used");
      }

      // CRITICAL: Verify the transaction on-chain
      try {
        await this.blockchain.verifyUSDCTransfer(
          txHash as `0x${string}`,
          game.entryFee
        );
      } catch (error) {
        throw new BadRequestError(
          `Invalid transaction: ${
            error instanceof Error ? error.message : "Unknown error"
          }`
        );
      }
    } else {
      // No txHash = no payment verification
      // In production, this should throw an error
      // For now, we allow it for testing (you can remove this later)
      throw new BadRequestError(
        "Transaction hash required for ticket purchase"
      );
    }

    // Create ticket
    const ticket = await this.prisma.ticket.create({
      data: {
        userId,
        gameId,
        tier: 1, // Default tier
        paidAmount: game.entryFee,
        status: "PAID",
        txHash: txHash || null,
      },
    });

    // Create GamePlayer entry
    await this.prisma.gamePlayer.create({
      data: {
        userId,
        gameId,
        score: 0,
      },
    });

    return ticket;
  }

  /**
   * Get user's ticket for a game
   */
  async getUserTicket(userId: number, gameId: number) {
    return this.prisma.ticket.findFirst({
      where: {
        userId,
        gameId,
        status: "PAID",
      },
    });
  }

  /**
   * Get all tickets for a game
   */
  async getGameTickets(gameId: number) {
    return this.prisma.ticket.findMany({
      where: { gameId, status: "PAID" },
      include: {
        user: {
          select: { fid: true, username: true, pfp: true },
        },
      },
    });
  }
}

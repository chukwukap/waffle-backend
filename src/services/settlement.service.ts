import type { PrismaClient } from "../../prisma/generated/client.js";
import { BlockchainService } from "./blockchain.service";
import { MerkleService } from "./merkle.service";
import { NotFoundError, BadRequestError } from "#lib/errors";

interface WinnerPrize {
  userId: number;
  rank: number;
  prize: number;
  address: string | null;
}

export class SettlementService {
  private blockchain: BlockchainService;
  private merkle: MerkleService;

  constructor(private prisma: PrismaClient) {
    this.blockchain = new BlockchainService();
    this.merkle = new MerkleService();
  }

  /**
   * Calculate prize distribution based on game results
   */
  async calculatePrizes(gameId: number): Promise<WinnerPrize[]> {
    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
      include: {
        tickets: {
          where: { status: "PAID" },
        },
      },
    });

    if (!game) {
      throw new NotFoundError("Game");
    }

    // Get final rankings
    const players = await this.prisma.gamePlayer.findMany({
      where: { gameId },
      orderBy: { score: "desc" },
      include: {
        user: {
          select: { wallet: true },
        },
      },
    });

    const totalPot = game.tickets.length * game.entryFee;
    const platformFee = totalPot * 0.1; // 10% platform fee
    const prizePot = totalPot - platformFee;

    const winners: WinnerPrize[] = [];

    // Prize distribution logic
    if (players.length >= 3) {
      // Top 3 split: 60%, 25%, 15%
      winners.push({
        userId: players[0].userId,
        rank: 1,
        prize: prizePot * 0.6,
        address: players[0].user.wallet,
      });
      winners.push({
        userId: players[1].userId,
        rank: 2,
        prize: prizePot * 0.25,
        address: players[1].user.wallet,
      });
      winners.push({
        userId: players[2].userId,
        rank: 3,
        prize: prizePot * 0.15,
        address: players[2].user.wallet,
      });
    } else if (players.length === 2) {
      // Top 2 split: 70%, 30%
      winners.push({
        userId: players[0].userId,
        rank: 1,
        prize: prizePot * 0.7,
        address: players[0].user.wallet,
      });
      winners.push({
        userId: players[1].userId,
        rank: 2,
        prize: prizePot * 0.3,
        address: players[1].user.wallet,
      });
    } else if (players.length === 1) {
      // Winner takes all
      winners.push({
        userId: players[0].userId,
        rank: 1,
        prize: prizePot,
        address: players[0].user.wallet,
      });
    }

    return winners;
  }

  /**
   * Settle a game (mark as settled, calculate prizes, generate merkle tree)
   */
  async settleGame(gameId: number) {
    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
    });

    if (!game) {
      throw new NotFoundError("Game");
    }

    if (game.status === "SETTLED") {
      throw new BadRequestError("Game already settled");
    }

    if (game.status !== "ENDED") {
      throw new BadRequestError("Can only settle ended games");
    }

    // Calculate prizes
    const winners = await this.calculatePrizes(gameId);

    // Filter out winners without wallet addresses
    const winnersWithWallets = winners.filter((w) => w.address !== null);

    if (winnersWithWallets.length === 0) {
      throw new BadRequestError("No winners with wallet addresses");
    }

    // Generate merkle tree
    const merkleData = winnersWithWallets.map((w) => ({
      address: w.address!,
      amount: this.merkle.toSmallestUnit(w.prize), // Convert to USDC (6 decimals)
    }));

    const { root, tree } = this.merkle.generateTree(merkleData);

    // Update game status and store merkle tree
    await this.prisma.$transaction(async (tx) => {
      // Mark game as settled
      await tx.game.update({
        where: { id: gameId },
        data: {
          status: "SETTLED",
          merkleRoot: root,
          merkleTree: tree as any, // Store serialized tree
        },
      });

      // Update GamePlayer records with prizes and generate proofs
      for (let i = 0; i < winnersWithWallets.length; i++) {
        const winner = winnersWithWallets[i];

        // Generate proof for this winner
        const proof = this.merkle.getProof(
          tree,
          winner.address!,
          this.merkle.toSmallestUnit(winner.prize)
        );

        // Update GamePlayer with rank and winnings
        await tx.gamePlayer.update({
          where: {
            userId_gameId: { userId: winner.userId, gameId },
          },
          data: {
            rank: winner.rank,
            winnings: winner.prize,
          },
        });

        // Store merkle proof
        await tx.merkleProof.create({
          data: {
            gameId,
            userId: winner.userId,
            proof: proof as any,
            leafIndex: i,
            amount: this.merkle.toSmallestUnit(winner.prize),
          },
        });
      }
    });

    // Call smart contract to record settlement on-chain
    try {
      const txResult = await this.blockchain.submitResults(gameId, root);
      fastify.log.info(`Merkle root submitted to contract: ${txResult.hash}`);
    } catch (error) {
      fastify.log.error(`Failed to submit results to contract: ${error}`);
      // Continue anyway - data is in DB, can retry contract call later
    }

    return { success: true, winners: winnersWithWallets, merkleRoot: root };
  }

  /**
   * Get merkle proof for a user's prize claim
   */
  async getProof(gameId: number, userId: number) {
    const proof = await this.prisma.merkleProof.findUnique({
      where: {
        gameId_userId: { gameId, userId },
      },
      include: {
        user: {
          select: { wallet: true },
        },
      },
    });

    if (!proof) {
      throw new NotFoundError("Proof not found - user may not be a winner");
    }

    return {
      proof: proof.proof as string[],
      amount: proof.amount,
      address: proof.user.wallet,
    };
  }

  /**
   * Process refunds for a cancelled game
   */
  async processRefunds(gameId: number) {
    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
      include: {
        tickets: {
          where: { status: "PAID" },
          include: { user: true },
        },
      },
    });

    if (!game) {
      throw new NotFoundError("Game");
    }

    if (game.status !== "CANCELLED") {
      throw new BadRequestError("Can only refund cancelled games");
    }

    const refunds = game.tickets.map((ticket) => ({
      userId: ticket.userId,
      amount: ticket.paidAmount,
      address: ticket.user.wallet,
    }));

    // TODO: Process on-chain refunds via smart contract
    // This would batch-call the contract's refund function

    // Mark tickets as refunded
    await this.prisma.ticket.updateMany({
      where: { gameId, status: "PAID" },
      data: { status: "REFUNDED" },
    });

    return { success: true, refunds };
  }
}

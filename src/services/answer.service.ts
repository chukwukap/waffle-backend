import type { PrismaClient } from "../../prisma/generated/client.js";
import type { Redis } from "ioredis";
import { NotFoundError, BadRequestError } from "#lib/errors";
import { calculateScore, QuestionDifficulty } from "#lib/scoring";

export interface SubmitAnswerInput {
  userId: number;
  gameId: number;
  questionId: number;
  selectedIndex: number;
  timeTakenMs: number;
}

export class AnswerService {
  constructor(
    private prisma: PrismaClient,
    private redis: Redis
  ) {}

  /**
   * Submit an answer to a question
   */
  async submitAnswer(input: SubmitAnswerInput) {
    const { userId, gameId, questionId, selectedIndex, timeTakenMs } = input;

    // Get question
    const question = await this.prisma.question.findUnique({
      where: { id: questionId },
      select: { correctIndex: true, durationSec: true, gameId: true },
    });

    if (!question) {
      throw not NotFoundError("Question");
    }

    if (question.gameId !== gameId) {
      throw new BadRequestError("Question does not belong to this game");
    }

    // Check if answer already exists (idempotency)
    const existingAnswer = await this.prisma.answer.findUnique({
      where: {
        userId_questionId: { userId, questionId },
      },
    });

    if (existingAnswer) {
      // Return existing answer
      return {
        accepted: true,
        pointsEarned: existingAnswer.pointsEarned,
        isCorrect: existingAnswer.isCorrect,
      };
    }

    // Calculate if correct
    const isCorrect = selectedIndex === question.correctIndex;

    // Get consecutive correct answers for combo bonus
    const recentAnswers = await this.prisma.answer.findMany({
      where: {
        userId,
        gameId,
        questionId: { not: questionId },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { isCorrect: true },
    });

    let consecutiveCorrect = 0;
    for (const ans of recentAnswers) {
      if (ans.isCorrect) consecutiveCorrect++;
      else break;
    }

    // Calculate score
    const scoreResult = calculateScore({
      timeTakenMs,
      maxTimeSec: question.durationSec || 10,
      isCorrect,
      difficulty: QuestionDifficulty.MEDIUM,
      consecutiveCorrect,
    });

    // Save answer and update score atomically
    const result = await this.prisma.$transaction(async (tx) => {
      // Create answer
      const answer = await tx.answer.create({
        data: {
          userId,
          gameId,
          questionId,
          selectedIndex,
          isCorrect,
          latencyMs: timeTakenMs,
          pointsEarned: scoreResult.score,
        },
      });

      // Update GamePlayer score
      const gamePlayer = await tx.gamePlayer.update({
        where: {
          userId_gameId: { userId, gameId },
        },
        data: {
          score: { increment: scoreResult.score },
        },
        select: { score: true, rank: true },
      });

      return {
        answer,
        newScore: gamePlayer.score,
        rank: gamePlayer.rank,
      };
    });

    return {
      accepted: true,
      pointsEarned: scoreResult.score,
      isCorrect,
      newScore: result.newScore,
      rank: result.rank || 0,
    };
  }
}

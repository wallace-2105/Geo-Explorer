import { randomUUID } from "node:crypto";
import { AppError } from "../errors/app-error.js";
import type { AIProvider } from "../ai/ai-provider.js";
import type { Difficulty, Level, Technology } from "../types/domain.js";
import { prisma } from "../lib/prisma.js";
import { env } from "../config/env.js";

export class ChallengeService {
  private challenges = new Map<string, any>();

  private historyItems = new Map<string, any[]>();

  constructor(private readonly ai: AIProvider) {}

  async generate(input: {
    technology: Technology;
    level: Level;
    difficulty: Difficulty;
    userId: string;
  }) {
    const content = await this.ai.generateChallenge(input);
    const challenge = {
      ...content,
      id: `chl-${randomUUID()}`,
      generatedAt: new Date().toISOString(),
    };
    this.challenges.set(challenge.id, challenge);
    return challenge;
  }

  async get(id: string, userId: string) {
    const challenge = this.challenges.get(id);
    if (!challenge) {
      throw new AppError(
        "CHALLENGE_NOT_FOUND",
        "Desafio não encontrado. Por favor gere um novo desafio.",
        404,
      );
    }
    return challenge;
  }

  async submit(input: {
    challengeId: string;
    code: string;
    language?: string | undefined;
    userId: string;
  }) {
    const challenge = await this.get(input.challengeId, input.userId);
    const evaluation = await this.ai.evaluateSolution({
      challenge: challenge,
      code: input.code,
      language: input.language,
    });

    const status = evaluation.score >= 70 ? "passed" : "failed";

    let submissionId = `sub-${randomUUID()}`;
    let solvedAt = new Date();

    if (env.NODE_ENV === "test") {
      const userHistory = this.historyItems.get(input.userId) || [];
      userHistory.unshift({
        challengeId: input.challengeId,
        challengeTitle: challenge.title ?? "Untitled Challenge",
        technology: challenge.technology,
        level: challenge.level,
        difficulty: challenge.difficulty,
        status: status,
        solvedAt: solvedAt.toISOString(),
      });
      this.historyItems.set(input.userId, userHistory);
    } else {
      try {
        const result = await prisma.challengeHistory.create({
          data: {
            userId: input.userId,
            challengeId: input.challengeId,
            challengeTitle: challenge.title ?? "Untitled Challenge",
            technology: challenge.technology,
            level: challenge.level,
            difficulty: challenge.difficulty,
            status,
          },
        });
        submissionId = result.id;
        solvedAt = result.solvedAt;
      } catch (err) {
        if (env.NODE_ENV === "production") throw err;
        const userHistory = this.historyItems.get(input.userId) || [];
        userHistory.unshift({
          challengeId: input.challengeId,
          challengeTitle: challenge.title ?? "Untitled Challenge",
          technology: challenge.technology,
          level: challenge.level,
          difficulty: challenge.difficulty,
          status,
          solvedAt: solvedAt.toISOString(),
        });
        this.historyItems.set(input.userId, userHistory);
      }
    }

    return {
      submissionId,
      status,
      score: evaluation.score,
      feedback: evaluation.feedback,
      submittedAt: solvedAt.toISOString(),
    };
  }

  async history(userId: string) {
    if (env.NODE_ENV === "test") return this.historyItems.get(userId) || [];
    try {
      const history = await prisma.challengeHistory.findMany({
        where: { userId },
        orderBy: { solvedAt: "desc" },
      });
      return history.map((item) => ({
        challengeId: item.challengeId,
        challengeTitle: item.challengeTitle,
        technology: item.technology,
        level: item.level,
        difficulty: item.difficulty,
        status: item.status,
        solvedAt: item.solvedAt.toISOString(),
      }));
    } catch (error) {
      if (env.NODE_ENV === "production") throw error;
      return this.historyItems.get(userId) || [];
    }
  }
}

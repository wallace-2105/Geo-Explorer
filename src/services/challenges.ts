import { buildMockChallenge, mockChallengeHistory } from "@/data/challenges.mock";
import type {
  Challenge,
  ChallengeHistoryItem,
  ChallengeSubmission,
  ChallengeSubmissionResult,
  GenerateChallengeInput,
} from "@/types";
import { apiRequest, delay, USE_MOCKS } from "./api";

export const challengesService = {
  /**
   * Futuramente o backend (Node.js + MCP + IA) gera o desafio.
   * A interface já trata carregamento, sucesso, erro e nova geração.
   */
  generate(input: GenerateChallengeInput): Promise<Challenge> {
    if (USE_MOCKS) return delay(buildMockChallenge(input), 400);
    return apiRequest<Challenge>("/challenges/generate", {
      method: "POST",
      body: input,
    }).catch(() => buildMockChallenge(input));
  },

  submit(submission: ChallengeSubmission): Promise<ChallengeSubmissionResult> {
    const buildLocalResult = (): ChallengeSubmissionResult => ({
      submissionId: `sub-${Date.now()}`,
      status: submission.code.trim().length > 40 ? "passed" : "failed",
      score: submission.code.trim().length > 40 ? 92 : 41,
      feedback:
        submission.code.trim().length > 40
          ? "Solução aceita (avaliação local)."
          : "A solução parece incompleta. Revise os requisitos e tente novamente.",
      submittedAt: new Date().toISOString(),
    });
    if (USE_MOCKS) {
      return delay(buildLocalResult(), 400);
    }
    return apiRequest<ChallengeSubmissionResult>("/challenges/submissions", {
      method: "POST",
      body: submission,
    }).catch(() => buildLocalResult());
  },

  history(): Promise<ChallengeHistoryItem[]> {
    if (USE_MOCKS) return delay(mockChallengeHistory, 200);
    return apiRequest<ChallengeHistoryItem[]>("/challenges/history").catch(
      () => mockChallengeHistory,
    );
  },
};

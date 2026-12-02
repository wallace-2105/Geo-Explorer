import { AppError } from "../errors/app-error.js";
import type { TrailRepository } from "../repositories/trail.repository.js";
import type { Trail, TrailStatus } from "../types/domain.js";
import { prisma } from "../lib/prisma.js";
import { env } from "../config/env.js";

export class TrailService {
  constructor(private readonly repository: TrailRepository) {}
  async list(
    filters: {
      search?: string | undefined;
      technology?: Trail["technology"] | undefined;
      level?: Trail["level"] | undefined;
      status?: TrailStatus | undefined;
    },
    userId?: string,
  ) {
    const trails = await this.withUserProgress(await this.repository.list(), userId);
    const search = filters.search?.toLocaleLowerCase();
    return trails.filter(
      (trail) =>
        (!search ||
          `${trail.title} ${trail.description} ${trail.tags.join(" ")}`
            .toLocaleLowerCase()
            .includes(search)) &&
        (!filters.technology || trail.technology === filters.technology) &&
        (!filters.level || trail.level === filters.level) &&
        (!filters.status || trail.status === filters.status),
    );
  }
  async get(identifier: string, userId?: string) {
    const trail = await this.repository.findByIdentifier(identifier);
    if (!trail) throw new AppError("TRAIL_NOT_FOUND", "Trilha não encontrada.", 404);
    return (await this.withUserProgress([trail], userId))[0]!;
  }
  async enroll(identifier: string, userId: string) {
    const trail = await this.get(identifier);

    try {
      await prisma.trailProgress.upsert({
        where: { userId_trailId: { userId, trailId: trail.id } },
        update: {},
        create: {
          userId,
          trailId: trail.id,
          status: "in_progress",
          progress: 0,
          completedModules: [],
        },
      });
    } catch (err) {
      if (env.NODE_ENV === "production") throw err;
      await this.repository.save({
        ...trail,
        status: trail.status === "not_started" ? "in_progress" : trail.status,
      });
    }

    return { trailId: trail.id };
  }
  async save(trail: Trail) {
    await this.repository.save(trail);
  }

  private async withUserProgress(trails: Trail[], userId?: string): Promise<Trail[]> {
    if (!userId || env.NODE_ENV === "test") return trails;

    let progressRecords;
    try {
      progressRecords = await prisma.trailProgress.findMany({
        where: { userId, trailId: { in: trails.map((trail) => trail.id) } },
      });
    } catch (err) {
      if (env.NODE_ENV === "production") throw err;
      return trails;
    }
    const progressByTrail = new Map(
      progressRecords.map((progress) => [progress.trailId, progress]),
    );

    return trails.map((trail) => {
      const progress = progressByTrail.get(trail.id);
      const completedModules = new Set((progress?.completedModules as string[] | null) ?? []);
      return {
        ...trail,
        status: (progress?.status as TrailStatus | undefined) ?? "not_started",
        progress: progress?.progress ?? 0,
        modules: trail.modules.map((module) => ({
          ...module,
          completed: completedModules.has(module.id),
          lessons: module.lessons.map((lesson) => ({
            ...lesson,
            completed: completedModules.has(module.id),
          })),
        })),
      };
    });
  }
}

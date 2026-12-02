import type { UserProfile } from "../types/domain.js";
import { TrailService } from "./trail.service.js";
import { AppError } from "../errors/app-error.js";
import { prisma } from "../lib/prisma.js";
import { env } from "../config/env.js";

const baseUser = {
  headline: "Desenvolvedor full-stack",
  technologies: ["TypeScript", "Node.js", "React", "JavaScript", "Python"],
} as const;

export class UserService {
  private inMemoryUsers = new Map<string, any>();

  constructor(private readonly trails: TrailService) {}

  async get(id: string, userToken?: any): Promise<UserProfile> {
    if (!id) throw new AppError("USER_NOT_FOUND", "Usuário não encontrado.", 404);

    let firstName = "Dev";
    let lastName = "User";
    const email = userToken?.email ?? "dev@geoexplorer.dev";

    if (userToken?.user_metadata) {
      if (userToken.user_metadata.first_name) firstName = userToken.user_metadata.first_name;
      if (userToken.user_metadata.last_name) lastName = userToken.user_metadata.last_name;
    }

    let userCreatedAt = new Date();
    let savedProgress: any[] = [];
    let certificates: any[] = [];
    let history: any[] = [];

    if (env.NODE_ENV === "test") {
      const cached = this.inMemoryUsers.get(id);
      if (cached) {
        userCreatedAt = cached.createdAt;
      } else {
        this.inMemoryUsers.set(id, { id, firstName, lastName, email, createdAt: userCreatedAt });
      }
    } else {
      try {
        const user = await prisma.user.upsert({
          where: { id },
          update: { firstName, lastName, email },
          create: { id, firstName, lastName, email },
        });
        userCreatedAt = user.createdAt;
        savedProgress = await prisma.trailProgress.findMany({ where: { userId: id } });
        certificates = await prisma.certificate.findMany({ where: { userId: id } });
        history = await prisma.challengeHistory.findMany({ where: { userId: id } });
      } catch (err) {
        if (env.NODE_ENV === "production") throw err;
        const cached = this.inMemoryUsers.get(id);
        if (cached) {
          userCreatedAt = cached.createdAt;
        } else {
          this.inMemoryUsers.set(id, { id, firstName, lastName, email, createdAt: userCreatedAt });
        }
      }
    }

    const trails = await this.trails.list({}, id);

    const effective = savedProgress.length
      ? savedProgress.map((p) => ({ status: p.status, percent: p.progress }))
      : trails.map((trail) => ({ status: trail.status, percent: trail.progress }));

    const active = effective.filter((item) => item.status === "in_progress");
    const currentProgress = active.length
      ? Math.round(active.reduce((sum, item) => sum + item.percent, 0) / active.length)
      : 0;

    return {
      ...baseUser,
      id,
      name: `${firstName} ${lastName}`.trim(),
      email,
      memberSince: userCreatedAt.toISOString(),
      technologies: [...baseUser.technologies],
      stats: {
        completedTrails: effective.filter((item) => item.status === "completed").length,
        challengesSolved: history.filter((item) => item.status === "passed").length,
        currentProgress,
        certificates: certificates.length,
        streakDays: 12,
        hoursStudied: trails
          .filter((trail) => trail.status === "completed")
          .reduce((sum, trail) => sum + trail.estimatedHours, 0),
      },
    };
  }
}

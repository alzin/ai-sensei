import { NotFoundError } from "@/domain/errors/app-error";
import type { AvatarSession, AvatarSessionService, VideoTeacher } from "@/domain/services/avatar-session-service";
import type { Logger } from "@/domain/services/logger";

export interface StartAvatarSessionInput {
  readonly userId: string;
  readonly teacher?: VideoTeacher;
  readonly longestSeconds?: number;
}

export interface LiveLessonSwitch {
  readonly enabled: boolean;
}

export class StartAvatarSessionUseCase {
  constructor(
    private readonly sessions: AvatarSessionService,
    private readonly liveLessons: LiveLessonSwitch,
    private readonly logger: Logger
  ) { }

  async execute(input: StartAvatarSessionInput): Promise<AvatarSession> {
    if (!this.liveLessons.enabled || !this.sessions.enabled) {
      throw new NotFoundError("The video teacher is not available.");
    }
    const teacher = input.teacher ?? "video";
    const session = await this.sessions.createSession(teacher, input.longestSeconds);
    this.logger.scope("live").info(`video teacher session started for user ${input.userId} · ${teacher}`);
    return session;
  }
}

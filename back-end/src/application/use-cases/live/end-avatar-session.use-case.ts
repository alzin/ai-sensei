import type { AvatarSessionService } from "@/domain/services/avatar-session-service";

export interface EndAvatarSessionInput {
  readonly sessionId: string;
}

export class EndAvatarSessionUseCase {
  constructor(private readonly sessions: AvatarSessionService) { }

  async execute(input: EndAvatarSessionInput): Promise<void> {
    await this.sessions.endSession?.(input.sessionId);
  }
}

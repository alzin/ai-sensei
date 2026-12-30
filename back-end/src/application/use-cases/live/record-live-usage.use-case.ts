import type { CostTracker } from "@/application/services/cost-tracker";
import type { LiveSessionService } from "@/domain/services/live-session-service";

export interface LiveUsageInput {
  readonly userId: string;
  readonly textInputTokens: number;
  readonly cachedTextInputTokens: number;
  readonly textOutputTokens: number;
  readonly audioInputTokens: number;
  readonly cachedAudioInputTokens: number;
  readonly audioOutputTokens: number;
}

export class RecordLiveUsageUseCase {
  constructor(
    private readonly sessions: Pick<LiveSessionService, "enabled" | "model">,
    private readonly costTracker: Pick<CostTracker, "track">
  ) { }

  async execute(input: LiveUsageInput): Promise<void> {
    if (!this.sessions.enabled) return;
    await this.costTracker.track(
      input.userId,
      {
        model: this.sessions.model,
        inputTokens: input.textInputTokens,
        cachedInputTokens: input.cachedTextInputTokens,
        outputTokens: input.textOutputTokens,
        audio: {
          inputTokens: input.audioInputTokens,
          cachedInputTokens: input.cachedAudioInputTokens,
          outputTokens: input.audioOutputTokens
        }
      },
      { countAsQuestion: input.audioOutputTokens > 0 }
    );
  }
}

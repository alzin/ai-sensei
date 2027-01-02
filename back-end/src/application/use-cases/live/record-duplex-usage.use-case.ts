import type { CostTracker } from "@/application/services/cost-tracker";
import type { DuplexSessionService } from "@/domain/services/duplex-session-service";

export interface DuplexUsageInput {
  readonly userId: string;
  readonly seconds: number;
}

export class RecordDuplexUsageUseCase {
  constructor(
    private readonly sessions: Pick<DuplexSessionService, "enabled" | "model">,
    private readonly costTracker: Pick<CostTracker, "track">
  ) { }

  async execute(input: DuplexUsageInput): Promise<void> {
    if (!this.sessions.enabled || input.seconds <= 0) return;
    await this.costTracker.track(input.userId, {
      model: this.sessions.model,
      inputTokens: 0,
      outputTokens: 0,
      seconds: input.seconds
    });
  }
}

import type { AiUsage } from "@/domain/services/ai-usage";
import type { ModelRate, TokenRate } from "./model-rate";
import { DEFAULT_RATE } from "./model-rate";
import type { Logger } from "@/domain/services/logger";

interface TokenCounts {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cachedInputTokens?: number;
}

export class CostCalculator {
  private readonly warnedModels = new Set<string>();

  constructor(
    private readonly pricing: Readonly<Record<string, ModelRate>>,
    private readonly logger?: Logger
  ) { }

  usd(usage: AiUsage): number {
    const rate = this.pricing[usage.model] ?? this.fallback(usage.model);
    const text = CostCalculator.tokensUsd(usage, rate);
    const audio = usage.audio ? CostCalculator.tokensUsd(usage.audio, rate.audio ?? rate) : 0;
    const duration = ((usage.seconds ?? 0) / 60) * (rate.perMinute ?? 0);
    return text + audio + duration;
  }

  private static tokensUsd(counts: TokenCounts, rate: TokenRate): number {
    const cached = Math.min(counts.cachedInputTokens ?? 0, counts.inputTokens);
    const freshInput = counts.inputTokens - cached;
    const cachedRate = rate.cachedInputPer1M ?? rate.inputPer1M;
    return (
      (freshInput / 1_000_000) * rate.inputPer1M +
      (cached / 1_000_000) * cachedRate +
      (counts.outputTokens / 1_000_000) * rate.outputPer1M
    );
  }

  private fallback(model: string): ModelRate {
    if (this.logger && !this.warnedModels.has(model)) {
      this.warnedModels.add(model);
      this.logger.warn(
        `no price configured for model "${model}" — its cost is counted as $0`
      );
    }
    return DEFAULT_RATE;
  }
}

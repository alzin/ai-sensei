import type { Logger } from "@/domain/services/logger";

export type LiveHealthKind =
  | "summary"
  | "unheard"
  | "silent"
  | "muted"
  | "restored"
  | "error"
  | "reconnected";

export interface LiveHealthInput {
  readonly kind: LiveHealthKind;
  readonly detail: string;
  readonly gainControl: "on" | "off" | "unknown";
  readonly listenedSeconds: number;
  readonly audibleSeconds: number;
  readonly silentSeconds: number;
  readonly peakLevel: number;
  readonly speechLevel: number;
  readonly heardTurns: number;
  readonly unheard: number;
}

const HEADLINES: Record<LiveHealthKind, string> = {
  summary: "lesson microphone summary",
  unheard: "learner audible but not heard",
  silent: "microphone sends pure silence",
  muted: "microphone muted by the system",
  restored: "microphone restored",
  error: "realtime error",
  reconnected: "lesson reconnected"
};

export function describeLiveHealth(input: LiveHealthInput): string {
  const headline = input.detail ? `${HEADLINES[input.kind]} (${input.detail})` : HEADLINES[input.kind];
  return [
    headline,
    `heard ${input.heardTurns} turns`,
    `unheard ${input.unheard}`,
    `listened ${input.listenedSeconds}s (audible ${input.audibleSeconds}s, silent ${input.silentSeconds}s)`,
    `level peak ${input.peakLevel.toFixed(4)} speech ${input.speechLevel.toFixed(4)}`,
    `gain ${input.gainControl}`
  ].join(" · ");
}

export class RecordLiveHealthUseCase {
  constructor(private readonly logger: Logger) { }

  execute(input: LiveHealthInput): void {
    const line = describeLiveHealth(input);
    const log = this.logger.scope("live");
    if (input.kind === "summary" || input.kind === "restored") {
      log.info(line);
      return;
    }
    log.warn(line);
  }
}

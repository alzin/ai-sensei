export const MIC_AUDIBLE_LEVEL = 0.003;
export const MIC_UNHEARD_AFTER_MS = 1500;
export const MIC_QUIET_RESET_MS = 2500;
export const MIC_SILENT_AFTER_MS = 8000;

export interface MicReading {
  level: number;
  durationMs: number;
}

export type MicFinding = "unheard" | "silent";

export interface MicSummary {
  listenedSeconds: number;
  audibleSeconds: number;
  silentSeconds: number;
  peakLevel: number;
  speechLevel: number;
  heardTurns: number;
  unheard: number;
}

export class LiveMicWatch {
  private audibleRunMs = 0;
  private quietRunMs = 0;
  private silentRunMs = 0;
  private serverHearsSpeech = false;
  private unheardFlagged = false;
  private silentFlagged = false;

  private listenedMs = 0;
  private audibleMs = 0;
  private silentMs = 0;
  private audibleEnergy = 0;
  private peakLevel = 0;
  private heardTurns = 0;
  private unheard = 0;

  constructor(private readonly onFinding: (finding: MicFinding) => void) { }

  serverSpeech(speaking: boolean): void {
    this.serverHearsSpeech = speaking;
    if (speaking) this.resetRun();
  }

  turnHeard(): void {
    this.heardTurns += 1;
  }

  read(reading: MicReading, listening: boolean): void {
    const { level, durationMs } = reading;
    if (!listening || durationMs <= 0 || !Number.isFinite(level)) {
      this.resetRun();
      this.silentRunMs = 0;
      return;
    }

    this.listenedMs += durationMs;
    if (level > this.peakLevel) this.peakLevel = level;
    this.trackSilence(level, durationMs);
    const audible = level >= MIC_AUDIBLE_LEVEL;
    if (audible) {
      this.audibleMs += durationMs;
      this.audibleEnergy += level * level * durationMs;
    }
    if (this.serverHearsSpeech) return;

    if (!audible) {
      this.quietRunMs += durationMs;
      if (this.quietRunMs >= MIC_QUIET_RESET_MS) this.resetRun();
      return;
    }

    this.quietRunMs = 0;
    this.audibleRunMs += durationMs;
    if (this.audibleRunMs >= MIC_UNHEARD_AFTER_MS && !this.unheardFlagged) {
      this.unheardFlagged = true;
      this.unheard += 1;
      this.onFinding("unheard");
    }
  }

  summary(): MicSummary {
    return {
      listenedSeconds: Math.round(this.listenedMs / 1000),
      audibleSeconds: Math.round(this.audibleMs / 1000),
      silentSeconds: Math.round(this.silentMs / 1000),
      peakLevel: round(this.peakLevel),
      speechLevel: round(this.audibleMs > 0 ? Math.sqrt(this.audibleEnergy / this.audibleMs) : 0),
      heardTurns: this.heardTurns,
      unheard: this.unheard
    };
  }

  private trackSilence(level: number, durationMs: number): void {
    if (level > 0) {
      this.silentRunMs = 0;
      return;
    }
    this.silentMs += durationMs;
    this.silentRunMs += durationMs;
    if (this.silentRunMs >= MIC_SILENT_AFTER_MS && !this.silentFlagged) {
      this.silentFlagged = true;
      this.onFinding("silent");
    }
  }

  private resetRun(): void {
    this.audibleRunMs = 0;
    this.quietRunMs = 0;
    this.unheardFlagged = false;
  }
}

function round(level: number): number {
  return Math.round(level * 10000) / 10000;
}

import type { MicReading } from "./LiveMicWatch";

const SAMPLE_EVERY_MS = 250;

interface SourceTotals {
  energy: number;
  seconds: number;
}

export class LiveMicMeter {
  private timer: number | null = null;
  private previous: SourceTotals | null = null;

  constructor(
    private readonly sender: RTCRtpSender,
    private readonly onReading: (reading: MicReading) => void
  ) { }

  start(): void {
    if (this.timer !== null) return;
    this.timer = window.setInterval(() => void this.sample(), SAMPLE_EVERY_MS);
  }

  stop(): void {
    if (this.timer === null) return;
    window.clearInterval(this.timer);
    this.timer = null;
  }

  private async sample(): Promise<void> {
    const totals = await this.readTotals();
    if (!totals) return;
    const previous = this.previous;
    this.previous = totals;
    if (!previous || totals.seconds <= previous.seconds || totals.energy < previous.energy) return;

    const seconds = totals.seconds - previous.seconds;
    this.onReading({
      level: Math.sqrt((totals.energy - previous.energy) / seconds),
      durationMs: seconds * 1000
    });
  }

  private async readTotals(): Promise<SourceTotals | null> {
    let totals: SourceTotals | null = null;
    try {
      const stats = await this.sender.getStats();
      stats.forEach((report: { type?: string; totalAudioEnergy?: unknown; totalSamplesDuration?: unknown }) => {
        if (report.type !== "media-source") return;
        const { totalAudioEnergy: energy, totalSamplesDuration: seconds } = report;
        if (typeof energy === "number" && typeof seconds === "number") totals = { energy, seconds };
      });
    } catch {
      return null;
    }
    return totals;
  }
}

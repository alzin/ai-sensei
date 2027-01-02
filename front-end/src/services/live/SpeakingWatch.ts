type Timer = ReturnType<typeof setTimeout>;

export class SpeakingWatch {
  private speaking = false;
  private turns = 0;
  private quietTimer: Timer | null = null;

  constructor(
    private readonly quietAfterMs: number,
    private readonly onChange: (speaking: boolean) => void
  ) { }

  heard(): void {
    if (this.quietTimer !== null) clearTimeout(this.quietTimer);
    this.quietTimer = setTimeout(() => this.goQuiet(), this.quietAfterMs);
    if (this.speaking) return;
    this.speaking = true;
    this.onChange(true);
  }

  isSpeaking(): boolean {
    return this.speaking;
  }

  turnsFinished(): number {
    return this.turns;
  }

  reset(): void {
    if (this.quietTimer !== null) clearTimeout(this.quietTimer);
    this.quietTimer = null;
    this.speaking = false;
    this.turns = 0;
  }

  private goQuiet(): void {
    this.quietTimer = null;
    if (!this.speaking) return;
    this.speaking = false;
    this.turns += 1;
    this.onChange(false);
  }
}

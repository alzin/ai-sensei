export function askedBrain(input: { readonly brain?: string }): { readonly brain?: string } {
  return input.brain ? { brain: input.brain } : {};
}

export class LessonBrains {
  readonly offered: ReadonlyArray<string>;

  constructor(
    private readonly usual: string,
    others: ReadonlyArray<string> = []
  ) {
    this.offered = others.length > 0 ? [...new Set([usual, ...others])] : [];
  }

  chosen(asked?: string): string {
    return asked && this.offered.includes(asked) ? asked : this.usual;
  }
}

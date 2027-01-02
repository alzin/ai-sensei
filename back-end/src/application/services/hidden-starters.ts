import { PreconditionFailedError } from "@/domain/errors/app-error";
import type { StateStore } from "@/domain/services/state-store";

const MAX_ATTEMPTS = 4;

interface HiddenFile {
  readonly version: 1;
  readonly hidden: string[];
}

export class HiddenStarters {
  constructor(private readonly storage: StateStore) { }

  async of(userId: string): Promise<ReadonlySet<string>> {
    return new Set((await this.read(userId)).hidden);
  }

  async hide(userId: string, documentId: string): Promise<void> {
    for (let attempt = 1; ; attempt += 1) {
      const { hidden, eTag } = await this.read(userId);
      if (hidden.includes(documentId)) return;
      const file: HiddenFile = { version: 1, hidden: [...hidden, documentId] };
      try {
        await this.storage.put({
          key: this.keyFor(userId),
          body: Buffer.from(JSON.stringify(file), "utf-8"),
          contentType: "application/json",
          ...(eTag ? { ifMatch: eTag } : { ifNoneMatch: "*" as const })
        });
        return;
      } catch (error) {
        if (!(error instanceof PreconditionFailedError) || attempt >= MAX_ATTEMPTS) throw error;
      }
    }
  }

  private keyFor(userId: string): string {
    return `${userId}/starter-shelf.json`;
  }

  private async read(userId: string): Promise<{ hidden: string[]; eTag?: string }> {
    const stored = await this.storage.get(this.keyFor(userId));
    if (!stored) return { hidden: [] };
    const { hidden } = JSON.parse(stored.body.toString("utf-8")) as Partial<HiddenFile>;
    return { hidden: Array.isArray(hidden) ? hidden : [], eTag: stored.eTag };
  }
}

import type { BookFile } from "@/domain/entities/book-overview";
import type { StateStore } from "@/domain/services/state-store";

function isBookFile(value: unknown): value is BookFile {
  const file = value as Partial<BookFile> | null;
  return file?.version === 1 && Array.isArray(file.contents) && Array.isArray(file.overview?.chapters);
}

function waited(ms: number): Promise<null> {
  return new Promise((resolve) => setTimeout(() => resolve(null), ms));
}

export class BookOverviews {
  private readonly beingWritten = new Map<string, Promise<BookFile | null>>();

  constructor(private readonly storage: StateStore) { }

  keyFor(userId: string, documentId: string): string {
    return `${userId}/${documentId}/book.json`;
  }

  async read(userId: string, documentId: string): Promise<BookFile | null> {
    const stored = await this.storage.get(this.keyFor(userId, documentId));
    if (!stored) return null;
    try {
      const file: unknown = JSON.parse(stored.body.toString("utf-8"));
      return isBookFile(file) ? file : null;
    } catch {
      return null;
    }
  }

  async save(userId: string, documentId: string, file: BookFile): Promise<void> {
    await this.storage.put({
      key: this.keyFor(userId, documentId),
      body: Buffer.from(JSON.stringify(file), "utf-8"),
      contentType: "application/json"
    });
  }

  async delete(userId: string, documentId: string): Promise<void> {
    await this.storage.delete(this.keyFor(userId, documentId));
  }

  writtenOnce(userId: string, documentId: string, write: () => Promise<BookFile>): Promise<BookFile | null> {
    const key = this.keyFor(userId, documentId);
    const underWay = this.beingWritten.get(key);
    if (underWay) return underWay;
    const writing = write().finally(() => this.beingWritten.delete(key));
    this.beingWritten.set(
      key,
      writing.catch(() => null)
    );
    return writing;
  }

  async within(userId: string, documentId: string, waitMs: number): Promise<BookFile | null> {
    const underWay = this.beingWritten.get(this.keyFor(userId, documentId));
    const written = underWay ? await Promise.race([underWay, waited(waitMs)]) : null;
    return written ?? this.read(userId, documentId);
  }
}

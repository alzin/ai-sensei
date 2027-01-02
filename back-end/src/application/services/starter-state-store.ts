import type { StarterLibrary } from "@/application/services/starter-library";
import type { StarterBook } from "@/domain/entities/starter-book";
import type { RetrievedFile, StoredFileInput } from "@/domain/services/file-storage";
import type { StateStore } from "@/domain/services/state-store";

const OVERVIEW_FILE = "book.json";

export class StarterStateStore implements StateStore {
  constructor(
    private readonly own: StateStore,
    private readonly starters: Pick<StarterLibrary, "find" | "overview">
  ) { }

  async get(key: string): Promise<RetrievedFile | null> {
    const book = await this.starterOf(key);
    if (!book) return this.own.get(key);
    return key.endsWith(`/${OVERVIEW_FILE}`) ? this.starters.overview(book) : null;
  }

  async put(input: StoredFileInput): Promise<void> {
    if (!(await this.starterOf(input.key))) await this.own.put(input);
  }

  async delete(key: string): Promise<void> {
    if (!(await this.starterOf(key))) await this.own.delete(key);
  }

  private async starterOf(key: string): Promise<StarterBook | undefined> {
    const [, documentId, file] = key.split("/");
    return documentId && file ? this.starters.find(documentId) : undefined;
  }
}

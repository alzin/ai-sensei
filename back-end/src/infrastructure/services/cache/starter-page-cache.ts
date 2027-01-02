import type { StarterLibrary } from "@/application/services/starter-library";
import type { CachedPage, PageCache } from "@/domain/services/page-cache";

export class StarterPageCache implements PageCache {
  constructor(
    private readonly own: PageCache,
    private readonly starters: Pick<StarterLibrary, "find" | "page">
  ) { }

  async get(userId: string, documentId: string, pageNumber: number): Promise<CachedPage | undefined> {
    const book = await this.starters.find(documentId);
    return book ? this.starters.page(book, pageNumber) : this.own.get(userId, documentId, pageNumber);
  }

  async set(userId: string, documentId: string, pageNumber: number, page: CachedPage): Promise<void> {
    if (!(await this.starters.find(documentId))) await this.own.set(userId, documentId, pageNumber, page);
  }

  retain(userId: string, documentId: string, pageNumbers: number[]): Promise<void> {
    return this.own.retain(userId, documentId, pageNumbers);
  }

  clear(userId: string): Promise<void> {
    return this.own.clear(userId);
  }
}

import type { HiddenStarters } from "@/application/services/hidden-starters";
import { starterFolder, type StarterLibrary } from "@/application/services/starter-library";
import type { DocumentRecord } from "@/domain/entities/document";
import type { StarterBook } from "@/domain/entities/starter-book";
import type { DocumentRepository } from "@/domain/repositories/document-repository";

// Older than any upload, so a learner's own books always come first.
const shelvedAt = (position: number): string => new Date(Date.UTC(2020, 0, 1) - position * 86_400_000).toISOString();

function asDocument(book: StarterBook, position: number, userId: string): DocumentRecord {
  const { id, title, pageCount, fileSize, slug, cover, author, license, licenseUrl, sourceUrl } = book;
  const addedAt = shelvedAt(position);
  return {
    id,
    userId,
    title,
    fileName: `${title}.pdf`,
    mimeType: "application/pdf",
    fileType: "pdf",
    fileSize,
    status: "ready",
    pageCount,
    storagePath: `${starterFolder(book)}/book.pdf`,
    createdAt: addedAt,
    updatedAt: addedAt,
    starter: { slug, cover, author, license, licenseUrl, sourceUrl }
  };
}

export class StarterDocumentRepository implements DocumentRepository {
  constructor(
    private readonly own: DocumentRepository,
    private readonly starters: Pick<StarterLibrary, "books" | "find">,
    private readonly hiddenStarters: Pick<HiddenStarters, "of" | "hide">
  ) { }

  save(record: DocumentRecord): Promise<void> {
    return this.own.save(record);
  }

  async findById(id: string, userId: string): Promise<DocumentRecord | null> {
    const books = await this.starters.books();
    const position = books.findIndex((book) => book.id === id);
    return position < 0 ? this.own.findById(id, userId) : asDocument(books[position]!, position, userId);
  }

  async listReady(userId: string): Promise<DocumentRecord[]> {
    const [own, books, hidden] = await Promise.all([
      this.own.listReady(userId),
      this.starters.books(),
      this.hiddenStarters.of(userId)
    ]);
    const starters = books.map((book, position) => asDocument(book, position, userId));
    return [...own, ...starters.filter(({ id }) => !hidden.has(id))];
  }

  async delete(id: string, userId: string): Promise<void> {
    if (await this.starters.find(id)) await this.hiddenStarters.hide(userId, id);
    else await this.own.delete(id, userId);
  }
}

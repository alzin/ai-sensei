import type { StarterBook } from "@/domain/entities/starter-book";
import type { FileStorage, RetrievedFile } from "@/domain/services/file-storage";
import type { Logger } from "@/domain/services/logger";
import type { CachedPage } from "@/domain/services/page-cache";

const CATALOGUE_KEY = "starter/catalogue.json";
const CATALOGUE_KEPT_MS = 10 * 60_000;
const RETRY_AFTER_MS = 30_000;
const BLOCKS_KEPT = 24;

interface Catalogue {
  readonly pagesPerBlock: number;
  readonly books: ReadonlyArray<StarterBook>;
}

type PageBlock = Readonly<Record<string, CachedPage>>;

const EMPTY: Catalogue = { pagesPerBlock: 1, books: [] };

export const starterFolder = (book: Pick<StarterBook, "slug">): string => `starter/${book.slug}`;

function parsed<T>(file: RetrievedFile): T {
  return JSON.parse(file.body.toString("utf-8")) as T;
}

export class StarterLibrary {
  private catalogue: Promise<Catalogue> | null = null;
  private known: Catalogue = EMPTY;
  private readAgainAt = 0;
  private readonly overviews = new Map<string, Promise<RetrievedFile | null>>();
  private readonly blocks = new Map<string, Promise<PageBlock>>();

  constructor(
    private readonly files: Pick<FileStorage, "get">,
    private readonly logger: Logger,
    private readonly now: () => number = Date.now
  ) { }

  async books(): Promise<ReadonlyArray<StarterBook>> {
    return (await this.current()).books;
  }

  async find(id: string): Promise<StarterBook | undefined> {
    return (await this.books()).find((book) => book.id === id);
  }

  overview(book: StarterBook): Promise<RetrievedFile | null> {
    return this.once(this.overviews, book.slug, () => this.files.get(`${starterFolder(book)}/book.json`));
  }

  async page(book: StarterBook, pageNumber: number): Promise<CachedPage | undefined> {
    const { pagesPerBlock } = await this.current();
    const number = Math.floor((pageNumber - 1) / pagesPerBlock);
    const key = `${starterFolder(book)}/pages/${number}.json`;
    const block = await this.once(this.blocks, key, async () => {
      const file = await this.files.get(key);
      return file ? parsed<PageBlock>(file) : {};
    });
    this.keepLatest(key);
    return block[String(pageNumber)];
  }

  private current(): Promise<Catalogue> {
    if (!this.catalogue || this.now() >= this.readAgainAt) {
      this.readAgainAt = this.now() + CATALOGUE_KEPT_MS;
      this.catalogue = this.readCatalogue();
    }
    return this.catalogue;
  }

  private async readCatalogue(): Promise<Catalogue> {
    try {
      const file = await this.files.get(CATALOGUE_KEY);
      this.known = file ? parsed<Catalogue>(file) : EMPTY;
      this.overviews.clear();
      this.blocks.clear();
    } catch (error) {
      this.readAgainAt = this.now() + RETRY_AFTER_MS;
      this.logger.scope("starter").warn("the starter books could not be listed", error);
    }
    return this.known;
  }

  private once<T>(kept: Map<string, Promise<T>>, key: string, read: () => Promise<T>): Promise<T> {
    const underWay = kept.get(key);
    if (underWay) return underWay;
    const reading = read();
    kept.set(key, reading);
    reading.catch(() => kept.delete(key));
    return reading;
  }

  private keepLatest(key: string): void {
    const block = this.blocks.get(key);
    if (!block) return;
    this.blocks.delete(key);
    this.blocks.set(key, block);
    for (const oldest of this.blocks.keys()) {
      if (this.blocks.size <= BLOCKS_KEPT) break;
      this.blocks.delete(oldest);
    }
  }
}

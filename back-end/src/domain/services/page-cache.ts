export interface CachedPage {
  readonly text: string;
  /** Where the text sits on the page (see DocumentPage.boxes). */
  readonly boxes?: number[];
}

export interface PageCache {
  get(userId: string, documentId: string, pageNumber: number): Promise<CachedPage | undefined>;
  set(userId: string, documentId: string, pageNumber: number, page: CachedPage): Promise<void>;
  retain(userId: string, documentId: string, pageNumbers: number[]): Promise<void>;
  clear(userId: string): Promise<void>;
}

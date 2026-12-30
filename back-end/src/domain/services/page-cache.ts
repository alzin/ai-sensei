export interface CachedPage {
  readonly text: string;
  readonly boxes?: number[];
}

export interface PageCache {
  get(userId: string, documentId: string, pageNumber: number): Promise<CachedPage | undefined>;
  set(userId: string, documentId: string, pageNumber: number, page: CachedPage): Promise<void>;
  retain(userId: string, documentId: string, pageNumbers: number[]): Promise<void>;
  clear(userId: string): Promise<void>;
}

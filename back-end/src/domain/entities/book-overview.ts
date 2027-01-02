export interface BookContentsEntry {
  readonly title: string;
  readonly page: number;
  readonly level: number;
}

export interface BookChapter {
  readonly title: string;
  readonly firstPage: number;
  readonly lastPage: number;
  readonly line: string;
}

export interface BookOverview {
  readonly title: string;
  readonly about: string;
  readonly audience: string;
  readonly chapters: ReadonlyArray<BookChapter>;
}

export interface BookFile {
  readonly version: 1;
  readonly overview: BookOverview;
  readonly contents: ReadonlyArray<BookContentsEntry>;
}

export interface BookPlace {
  readonly title: string;
  readonly firstPage: number;
  readonly lastPage: number;
  readonly startPage: number;
}

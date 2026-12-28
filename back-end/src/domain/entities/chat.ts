export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

/** A rectangle on a page, as shares (0 to 1) of the page's width and height. */
export interface CitationBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Citation {
  pageNumber: number;
  start: number;
  end: number;
  quote: string;
  /** Where the quote sits on the page; absent when the page has no stored positions. */
  boxes?: CitationBox[];
}

export interface Reference {
  pageNumber: number;
  citations: Citation[];
}

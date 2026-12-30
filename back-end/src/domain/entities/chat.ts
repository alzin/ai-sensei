export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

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
  boxes?: CitationBox[];
}

export interface Reference {
  pageNumber: number;
  citations: Citation[];
}

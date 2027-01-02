import type { OutlineEntry } from "@/lib/documentOutline";
import { api } from "@/services/apiBase";

export interface BookPlace {
  title: string;
  firstPage: number;
  lastPage: number;
  startPage: number;
}

export interface BookPlaceRequest {
  documentId: string;
  wanted: string;
  selectedPages: number[];
  contents: OutlineEntry[];
  brain?: string;
}

const CONTENTS_LINES_SENT = 400;
const WANTED_CHARS_SENT = 300;

export function describeBook(documentId: string, contents: OutlineEntry[], brain?: string): Promise<void> {
  return api
    .post("/api/live/book", { documentId, contents: contents.slice(0, CONTENTS_LINES_SENT), brain })
    .then(
      () => undefined,
      () => undefined
    );
}

export async function findBookPlace(request: BookPlaceRequest): Promise<BookPlace | null> {
  try {
    const { data } = await api.post<{ place?: BookPlace | null }>("/api/live/book/place", {
      ...request,
      wanted: request.wanted.slice(0, WANTED_CHARS_SENT),
      contents: request.contents.slice(0, CONTENTS_LINES_SENT)
    });
    return data.place ?? null;
  } catch {
    return null;
  }
}

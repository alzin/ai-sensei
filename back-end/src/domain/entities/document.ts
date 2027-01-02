import type { StarterCard } from "@/domain/entities/starter-book";

export type UploadKind = "pdf";

export type DocumentStatus = "ready" | "failed";

export interface DocumentRecord {
  id: string;
  userId: string;
  title: string;
  fileName: string;
  mimeType: string;
  fileType: UploadKind;
  fileSize: number;
  status: DocumentStatus;
  pageCount: number;
  storagePath: string;
  createdAt: string;
  updatedAt: string;
  error?: string | null;
  starter?: StarterCard;
}

export const PAGE_BOX_FIELDS = 6;
export const PAGE_BOX_SCALE = 10_000;

export interface DocumentPage {
  id?: string;
  documentId?: string;
  pageNumber: number;
  text: string;
  /**
   * Where each piece of `text` sits on the page, as the OCR service read it:
   * a flat list, six numbers per piece — `start, end, x, y, width, height`.
   * `start`/`end` index `text`; the rest are ten-thousandths of the page size
   * from its top-left corner. Absent for pages read before positions were kept.
   */
  boxes?: number[];
}

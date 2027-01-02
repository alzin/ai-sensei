import { create } from "zustand";
import { deleteDocument as deleteDocumentRequest, fetchDocument, listDocuments, uploadDocument } from "@/services/documentsApi";
import { toErrorMessage } from "@/lib/errors";
import { useBookshelfStore } from "./bookshelfStore";
import { useSessionStore } from "./sessionStore";
import { reduceExtraction } from "./extractionReducer";
import { stopExtractionWatch } from "./extractionStreamRunner";
import type { BookUpload, DocumentCitation, DocumentReference, DocumentSummary, ExtractionState, LoadedDocument, PageExtractionStreamEvent } from "@/types";

const CLOSED_DOCUMENT_STATE = {
  loadedDocument: null,
  highlight: null,
  activePage: 1,
  activeCitationKey: null,
  pageJump: null
} as const;

export interface PageJump {
  page: number;
  token: number;
}

interface DocumentStore {
  loadedDocument: LoadedDocument | null;
  openingDocument: boolean;
  upload: BookUpload | null;
  activePage: number;
  pageJump: PageJump | null;
  highlight: DocumentReference | null;

  activeCitationKey: string | null;
  library: DocumentSummary[];
  libraryLoading: boolean;
  libraryKnown: boolean;
  deletingId: string | null;

  uploadError: string | null;
  extraction: Record<string, ExtractionState>;
  applyExtractionEvent: (documentId: string, event: PageExtractionStreamEvent) => void;
  clearExtraction: (documentId: string) => void;
  setActivePage: (activePage: number) => void;
  jumpToPage: (page: number) => void;
  setUploadError: (uploadError: string | null) => void;
  applyReference: (reference: DocumentReference | null) => void;
  focusCitation: (citation: DocumentCitation) => void;
  uploadFile: (file: File | null) => Promise<string | null>;
  closeDocument: () => void;
  loadLibrary: () => Promise<void>;
  selectDocument: (documentId: string) => Promise<void>;
  refreshFileUrl: () => Promise<void>;
  freshFileUrl: () => Promise<string | null>;
  deleteDocument: (documentId: string) => Promise<void>;
  initLibrary: () => Promise<void>;
}

export const useDocumentStore = create<DocumentStore>((set, get) => ({
  loadedDocument: null,
  openingDocument: false,
  upload: null,
  activePage: 1,
  pageJump: null,
  highlight: null,
  activeCitationKey: null,
  library: [],
  libraryLoading: false,
  libraryKnown: false,
  deletingId: null,
  uploadError: null,
  extraction: {},

  applyExtractionEvent: (documentId, event) =>
    set((state) => ({
      extraction: {
        ...state.extraction,
        [documentId]: reduceExtraction(state.extraction[documentId], event)
      }
    })),

  clearExtraction: (documentId) =>
    set((state) => {
      const extraction = { ...state.extraction };
      delete extraction[documentId];
      return { extraction };
    }),

  setActivePage: (activePage) => set({ activePage, activeCitationKey: null }),

  jumpToPage: (page) => set((state) => ({ pageJump: { page, token: (state.pageJump?.token ?? 0) + 1 } })),

  setUploadError: (uploadError) => set({ uploadError }),

  applyReference: (reference) => {
    const firstCitation = reference?.citations[0] ?? null;
    set({
      highlight: reference,
      activeCitationKey: firstCitation ? citationKey(firstCitation) : null,
      ...(reference ? { activePage: reference.pageNumber } : null)
    });
  },

  focusCitation: (citation) => {
    set({
      activePage: citation.pageNumber,
      activeCitationKey: citationKey(citation)
    });
  },

  loadLibrary: async () => {
    set({ libraryLoading: true });
    try {
      const documents = await listDocuments();
      set({ library: documents });
      void useBookshelfStore.getState().keepOnly(documents.map((doc) => doc.id));
    } catch (error) {
      useSessionStore.getState().setError(toErrorMessage(error, "Library failed to load."));
    } finally {
      set({ libraryLoading: false, libraryKnown: true });
    }
  },

  selectDocument: async (documentId) => {
    if (get().loadedDocument?.document.id === documentId) {
      return;
    }
    set({ openingDocument: true, highlight: null, activeCitationKey: null });
    useSessionStore.getState().setError(null);
    get().clearExtraction(documentId);
    try {
      const data = await fetchDocument(documentId);
      set({
        loadedDocument: data,
        activePage: 1
      });
    } catch (error) {
      useSessionStore.getState().setError(toErrorMessage(error, "Document failed to load."));
    } finally {
      set({ openingDocument: false });
    }
  },

  refreshFileUrl: async () => {
    const current = get().loadedDocument;
    if (!current) return;
    try {
      const data = await fetchDocument(current.document.id);
      if (get().loadedDocument?.document.id !== current.document.id) return;
      set({ loadedDocument: data });
    } catch {
      // The viewer already shows the error.
    }
  },

  freshFileUrl: async () => {
    const current = get().loadedDocument;
    return current ? (await fetchDocument(current.document.id)).fileUrl : null;
  },

  uploadFile: async (file) => {
    if (!file || get().upload) {
      return null;
    }

    const title = file.name.replace(/\.pdf$/i, "");
    set({ upload: { title, percent: 0 }, uploadError: null });
    useSessionStore.getState().setError(null);

    try {
      const { documentId } = await uploadDocument(file, (percent) => set({ upload: { title, percent } }));
      useBookshelfStore.getState().remember(documentId, { openedAt: Date.now() });
      await get().loadLibrary();
      return documentId;
    } catch (error) {
      set({ uploadError: toErrorMessage(error, "Upload failed.") });
      return null;
    } finally {
      set({ upload: null });
    }
  },

  closeDocument: () => {
    const documentId = get().loadedDocument?.document.id;
    if (documentId) {
      stopExtractionWatch(documentId);
      get().clearExtraction(documentId);
    }
    set({ ...CLOSED_DOCUMENT_STATE });
  },

  deleteDocument: async (documentId) => {
    if (get().deletingId) return;
    set({ deletingId: documentId });
    useSessionStore.getState().setError(null);
    try {
      await deleteDocumentRequest(documentId);
      stopExtractionWatch(documentId);
      get().clearExtraction(documentId);
      set((state) => ({
        library: state.library.filter((doc) => doc.id !== documentId)
      }));
      if (get().loadedDocument?.document.id === documentId) {
        set({ ...CLOSED_DOCUMENT_STATE });
      }
    } catch (error) {
      useSessionStore.getState().setError(toErrorMessage(error, "Delete failed."));
    } finally {
      set({ deletingId: null });
    }
  },

  initLibrary: async () => {
    await get().loadLibrary();
  }
}));

export function citationKey(citation: DocumentCitation): string {
  return `${citation.pageNumber}:${citation.start}:${citation.end}`;
}


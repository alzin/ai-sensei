import { create } from "zustand";
import { persist } from "zustand/middleware";
import { unknownDetails, type BookDetails, type ShelfLayout, type ShelfSort } from "@/lib/bookshelf";
import { dropBookDetails, saveBookDetails, savedBookDetails } from "@/services/bookDetailsDb";

interface BookshelfStore {
  details: Record<string, BookDetails>;
  layout: ShelfLayout;
  sort: ShelfSort;
  setLayout: (layout: ShelfLayout) => void;
  setSort: (sort: ShelfSort) => void;
  recall: () => Promise<void>;
  remember: (id: string, known: Partial<Omit<BookDetails, "id">>) => void;
  keepOnly: (ids: string[]) => Promise<void>;
}

let recalled: Promise<void> | null = null;

export const useBookshelfStore = create<BookshelfStore>()(
  persist(
    (set, get) => ({
      details: {},
      layout: "shelf",
      sort: "opened",
      setLayout: (layout) => set({ layout }),
      setSort: (sort) => set({ sort }),

      recall: async () => {
        recalled ??= savedBookDetails().then((saved) => {
          const known = Object.fromEntries(saved.map((book) => [book.id, book]));
          set((state) => ({ details: { ...known, ...state.details } }));
        });
        await recalled;
      },

      remember: (id, known) => {
        void get()
          .recall()
          .then(() => {
            const details = { ...(get().details[id] ?? unknownDetails(id)), ...known };
            set((state) => ({ details: { ...state.details, [id]: details } }));
            return saveBookDetails(details);
          });
      },

      keepOnly: async (ids) => {
        await get().recall();
        const gone = Object.keys(get().details).filter((id) => !ids.includes(id));
        if (gone.length === 0) return;
        set((state) => ({
          details: Object.fromEntries(Object.entries(state.details).filter(([id]) => !gone.includes(id)))
        }));
        await Promise.all(gone.map(dropBookDetails));
      }
    }),
    {
      name: "bookshelf-prefs",
      partialize: ({ layout, sort }) => ({ layout, sort })
    }
  )
);

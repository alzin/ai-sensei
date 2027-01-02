import type { BookDetails } from "@/lib/bookshelf";

const DATABASE = "bookshelf";
const BOOKS = "books";

let database: Promise<IDBDatabase> | null = null;

function answerOf<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("The bookshelf could not be read."));
  });
}

function openDatabase(): Promise<IDBDatabase> {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(BOOKS, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("The bookshelf could not be opened."));
  });
  return database;
}

async function books(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  return (await openDatabase()).transaction(BOOKS, mode).objectStore(BOOKS);
}

export async function savedBookDetails(): Promise<BookDetails[]> {
  try {
    return await answerOf<BookDetails[]>((await books("readonly")).getAll());
  } catch {
    return [];
  }
}

export async function saveBookDetails(details: BookDetails): Promise<void> {
  try {
    await answerOf((await books("readwrite")).put(details));
  } catch {
    // Without storage the shelf still works for this visit.
  }
}

export async function dropBookDetails(id: string): Promise<void> {
  try {
    await answerOf((await books("readwrite")).delete(id));
  } catch {
    // Without storage there is nothing to drop.
  }
}

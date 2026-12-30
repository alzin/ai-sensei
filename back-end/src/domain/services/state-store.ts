import type { RetrievedFile, StoredFileInput } from "@/domain/services/file-storage";

export interface StateStore {
  get(key: string): Promise<RetrievedFile | null>;
  put(input: StoredFileInput): Promise<void>;
  delete(key: string): Promise<void>;
}

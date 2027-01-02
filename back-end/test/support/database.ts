import { PGlite } from "@electric-sql/pglite";
import type { SqlDatabase } from "@/infrastructure/database/sql";

export interface TestDatabase extends SqlDatabase {
  close(): Promise<void>;
}

export function pgliteDatabase(folder?: string): TestDatabase {
  const db = new PGlite(folder);
  return {
    query: async (sql, parameters = []) => (await db.query(sql, parameters as never[])).rows,
    transaction: (work) =>
      db.transaction((tx) =>
        work({ query: async (sql, parameters = []) => (await tx.query(sql, parameters as never[])).rows })
      ) as never,
    close: () => db.close()
  };
}

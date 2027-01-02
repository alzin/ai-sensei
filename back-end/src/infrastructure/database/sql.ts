import type { DataSource } from "typeorm";

export interface SqlRunner {
  query(sql: string, parameters?: unknown[]): Promise<unknown>;
}

export interface SqlDatabase extends SqlRunner {
  transaction<T>(work: (sql: SqlRunner) => Promise<T>): Promise<T>;
}

export type Row = Record<string, unknown>;

export function dateOf(value: unknown): Date {
  return value instanceof Date ? value : new Date(String(value));
}

export function rowsOf(result: unknown): Row[] {
  if (!Array.isArray(result)) return [];
  if (result.length === 2 && Array.isArray(result[0]) && typeof result[1] === "number") {
    return result[0] as Row[];
  }
  return result as Row[];
}

export function databaseOf(dataSource: DataSource): SqlDatabase {
  return {
    query: (sql, parameters) => dataSource.query(sql, parameters),
    transaction: (work) =>
      dataSource.transaction((manager) =>
        work({ query: (sql, parameters) => manager.query(sql, parameters) })
      )
  };
}

export class TablesOnce {
  private ready: Promise<void> | null = null;

  constructor(
    private readonly sql: SqlRunner,
    private readonly statements: ReadonlyArray<string>
  ) { }

  exist(): Promise<void> {
    this.ready ??= this.create().catch((error: unknown) => {
      this.ready = null;
      throw error;
    });
    return this.ready;
  }

  private async create(): Promise<void> {
    for (const statement of this.statements) await this.sql.query(statement);
  }
}

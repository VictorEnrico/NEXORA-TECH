import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import { Database, ExecResult, Param } from "./Database";

// getBuiltinModule evita problemas de resolução do módulo "node:sqlite" em ferramentas como o Jest
const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as typeof import("node:sqlite");

export class SqliteDatabase implements Database {
  readonly client = "sqlite" as const;
  private db: DatabaseSyncType;
  private emTransacao = false;

  constructor(arquivo: string) {
    this.db = new DatabaseSync(arquivo);
    this.db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
  }

  async query<T>(sql: string, params: Param[] = []): Promise<T[]> {
    return this.db.prepare(sql).all(...params) as T[];
  }

  async queryOne<T>(sql: string, params: Param[] = []): Promise<T | undefined> {
    return this.db.prepare(sql).get(...params) as T | undefined;
  }

  async execute(sql: string, params: Param[] = []): Promise<ExecResult> {
    const r = this.db.prepare(sql).run(...params);
    return { insertId: Number(r.lastInsertRowid), affectedRows: Number(r.changes) };
  }

  async exec(script: string): Promise<void> {
    this.db.exec(script);
  }

  async transaction<T>(fn: (tx: Database) => Promise<T>): Promise<T> {
    if (this.emTransacao) return fn(this);
    this.emTransacao = true;
    this.db.exec("BEGIN");
    try {
      const r = await fn(this);
      this.db.exec("COMMIT");
      return r;
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    } finally {
      this.emTransacao = false;
    }
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

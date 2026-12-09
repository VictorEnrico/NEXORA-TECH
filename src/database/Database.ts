/**
 * Contrato único de acesso ao banco. Os repositórios só conhecem esta interface,
 * então funcionam igual no MySQL (produção) e no SQLite (desenvolvimento e testes).
 * Toda consulta usa parâmetros "?" — nunca concatenação de valores no SQL.
 */
export type Param = string | number | null;

export interface ExecResult {
  insertId: number;
  affectedRows: number;
}

export interface Database {
  readonly client: "mysql" | "sqlite";
  query<T = Record<string, unknown>>(sql: string, params?: Param[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(sql: string, params?: Param[]): Promise<T | undefined>;
  execute(sql: string, params?: Param[]): Promise<ExecResult>;
  /** Executa um script com vários comandos (usado só pelas migrações). */
  exec(script: string): Promise<void>;
  transaction<T>(fn: (tx: Database) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** Erro de restrição UNIQUE, nos dois bancos. */
export function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; errcode?: number; message?: string };
  return e?.code === "ER_DUP_ENTRY" || e?.errcode === 2067 || e?.errcode === 1555 || /UNIQUE constraint failed/.test(e?.message ?? "");
}

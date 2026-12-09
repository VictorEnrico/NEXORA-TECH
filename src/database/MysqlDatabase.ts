import mysql, { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { Database, ExecResult, Param } from "./Database";

type Conexao = Pool | PoolConnection;

class MysqlExecutor implements Database {
  readonly client = "mysql" as const;
  constructor(protected conn: Conexao) {}

  async query<T>(sql: string, params: Param[] = []): Promise<T[]> {
    const [rows] = await this.conn.query<RowDataPacket[]>(sql, params);
    return rows as T[];
  }

  async queryOne<T>(sql: string, params: Param[] = []): Promise<T | undefined> {
    return (await this.query<T>(sql, params))[0];
  }

  async execute(sql: string, params: Param[] = []): Promise<ExecResult> {
    const [r] = await this.conn.query<ResultSetHeader>(sql, params);
    return { insertId: r.insertId, affectedRows: r.affectedRows };
  }

  async exec(script: string): Promise<void> {
    await this.conn.query(script);
  }

  async transaction<T>(fn: (tx: Database) => Promise<T>): Promise<T> {
    return fn(this); // já dentro de uma transação
  }

  async close(): Promise<void> {}
}

export class MysqlDatabase extends MysqlExecutor {
  constructor(private pool: Pool) {
    super(pool);
  }

  static create(cfg: { host: string; port: number; user: string; password: string; database: string; ssl?: mysql.SslOptions }): MysqlDatabase {
    const pool = mysql.createPool({
      ...cfg,
      connectionLimit: 20, // RNF03: 100 usuários simultâneos com folga
      dateStrings: true,
      decimalNumbers: true,
      multipleStatements: true,
      timezone: "local",
    });
    return new MysqlDatabase(pool);
  }

  override async transaction<T>(fn: (tx: Database) => Promise<T>): Promise<T> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const r = await fn(new MysqlExecutor(conn));
      await conn.commit();
      return r;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  override async close(): Promise<void> {
    await this.pool.end();
  }
}

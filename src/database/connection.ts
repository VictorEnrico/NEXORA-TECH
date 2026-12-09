import fs from "fs";
import path from "path";
import { env } from "../config/env";
import { Database } from "./Database";
import { MysqlDatabase } from "./MysqlDatabase";
import { SqliteDatabase } from "./SqliteDatabase";

export function createDatabase(override?: { client?: "mysql" | "sqlite"; file?: string }): Database {
  const client = override?.client ?? env.db.client;
  if (client === "mysql") {
    return MysqlDatabase.create({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      database: env.db.name,
      ssl: opcoesTls(),
    });
  }
  const file = override?.file ?? env.db.file;
  if (file !== ":memory:") fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  return new SqliteDatabase(file);
}

/** Opções de TLS do mysql2 conforme DB_SSL (ver config/env.ts). */
function opcoesTls() {
  switch (env.db.ssl) {
    case "verify":
      return env.db.sslCa ? { ca: fs.readFileSync(env.db.sslCa, "utf8"), rejectUnauthorized: true } : { rejectUnauthorized: true };
    case "sem-verificar":
      if (env.isProduction) throw new Error("DB_SSL=sem-verificar não é permitido em produção");
      return { rejectUnauthorized: false };
    default:
      return undefined;
  }
}

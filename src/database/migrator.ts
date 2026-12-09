import fs from "fs";
import path from "path";
import { Database } from "./Database";

const PASTA = path.resolve(__dirname, "..", "..", "migrations");

/**
 * Aplica, em ordem, as migrações numeradas (001_inicial.sql, 002_...) ainda não aplicadas.
 * Cada banco tem sua pasta (migrations/mysql e migrations/sqlite) com o mesmo conjunto de arquivos.
 */
export async function migrate(db: Database): Promise<string[]> {
  await db.exec(
    "CREATE TABLE IF NOT EXISTS schema_migrations (nome VARCHAR(120) PRIMARY KEY, aplicada_em VARCHAR(19) NOT NULL)",
  );
  const feitas = new Set((await db.query<{ nome: string }>("SELECT nome FROM schema_migrations")).map((r) => r.nome));
  const pasta = path.join(PASTA, db.client);
  const arquivos = fs.readdirSync(pasta).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
  const aplicadas: string[] = [];
  for (const arquivo of arquivos) {
    if (feitas.has(arquivo)) continue;
    await db.exec(fs.readFileSync(path.join(pasta, arquivo), "utf8"));
    await db.execute("INSERT INTO schema_migrations (nome, aplicada_em) VALUES (?, ?)", [
      arquivo,
      new Date().toISOString().slice(0, 19).replace("T", " "),
    ]);
    aplicadas.push(arquivo);
  }
  return aplicadas;
}

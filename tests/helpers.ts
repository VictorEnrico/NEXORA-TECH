import request from "supertest";
import { createApp } from "../src/app";
import { createContainer } from "../src/container";
import { Database } from "../src/database/Database";
import { createDatabase } from "../src/database/connection";
import { migrate } from "../src/database/migrator";
import { seed, SENHA_PADRAO_DEV } from "../src/database/seed";

export const SENHA = SENHA_PADRAO_DEV;

/** Recria o banco de teste do zero (SQLite em memória; MySQL quando DB_CLIENT=mysql, como no CI). */
async function bancoLimpo(): Promise<Database> {
  if (process.env.DB_CLIENT === "mysql") {
    const db = createDatabase({ client: "mysql" });
    const tabelas = await db.query<{ t: string }>("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE()");
    if (tabelas.length) await db.exec(`SET FOREIGN_KEY_CHECKS = 0; ${tabelas.map((x) => `DROP TABLE \`${x.t}\`;`).join(" ")} SET FOREIGN_KEY_CHECKS = 1;`);
    return db;
  }
  return createDatabase({ client: "sqlite", file: ":memory:" });
}

export async function montarAmbiente() {
  const db = await bancoLimpo();
  await migrate(db);
  await seed(db);
  const relogio = { agora: new Date() };
  const container = createContainer(db, () => relogio.agora);
  const app = createApp(container, { redesPermitidas: [], sessionSecret: "segredo-de-teste-com-mais-de-32-caracteres" });
  return { db, app, container, relogio };
}

export type Ambiente = Awaited<ReturnType<typeof montarAmbiente>>;

/** Agente HTTP já logado (cookie de sessão mantido entre as chamadas). */
export async function logar(app: Ambiente["app"], login: string, senha = SENHA) {
  const agente = request.agent(app);
  const r = await agente.post("/login").set("Accept", "application/json").send({ login, senha });
  if (r.status !== 200) throw new Error(`login ${login} falhou: ${r.status} ${JSON.stringify(r.body)}`);
  return agente;
}

export async function idDispositivo(db: Database, nome: string): Promise<number> {
  return (await db.queryOne<{ id_dispositivo: number }>("SELECT id_dispositivo FROM DISPOSITIVO_REDE WHERE nome = ?", [nome]))!.id_dispositivo;
}

import { createApp } from "./app";
import { env } from "./config/env";
import { createContainer } from "./container";
import { createDatabase } from "./database/connection";
import { migrate } from "./database/migrator";
import { seed } from "./database/seed";

async function main() {
  const db = createDatabase();
  const aplicadas = await migrate(db);
  if (aplicadas.length) console.log(`Migrações aplicadas: ${aplicadas.join(", ")}`);
  if (!env.isProduction && env.db.client === "sqlite") await seed(db, { somenteSeVazio: true });

  const app = createApp(createContainer(db));
  const server = app.listen(env.port, () => {
    console.log(`Nexora TI rodando em http://localhost:${env.port} (${env.db.client})`);
    if (!env.allowedNetworks.length) console.warn("Aviso: ALLOWED_NETWORKS vazio — sem restrição de rede (RNF07). Use só em desenvolvimento.");
  });
  const encerrar = () => server.close(() => db.close().then(() => process.exit(0)));
  process.on("SIGINT", encerrar);
  process.on("SIGTERM", encerrar);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

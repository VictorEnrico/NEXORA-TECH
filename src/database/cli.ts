import { createDatabase } from "./connection";
import { migrate } from "./migrator";
import { seed } from "./seed";

async function main() {
  const comando = process.argv[2];
  const db = createDatabase();
  try {
    if (comando === "migrate") {
      const feitas = await migrate(db);
      console.log(feitas.length ? `Migrações aplicadas: ${feitas.join(", ")}` : "Banco já está atualizado");
    } else if (comando === "seed") {
      await migrate(db);
      console.log((await seed(db, { somenteSeVazio: true })) ? "Dados de demonstração criados" : "O banco já tem dados; seed ignorado");
    } else {
      console.log("Uso: tsx src/database/cli.ts <migrate|seed>");
      process.exitCode = 1;
    }
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

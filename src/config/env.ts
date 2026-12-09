import dotenv from "dotenv";
import path from "path";

dotenv.config({ quiet: true });

function lista(valor: string | undefined): string[] {
  return (valor ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

const nodeEnv = process.env.NODE_ENV ?? "development";

export const env = {
  nodeEnv,
  isProduction: nodeEnv === "production",
  isTest: nodeEnv === "test",
  port: Number(process.env.PORT ?? 3000),
  sessionSecret: process.env.SESSION_SECRET ?? "",
  trustProxy: process.env.TRUST_PROXY === "1",
  allowedNetworks: lista(process.env.ALLOWED_NETWORKS),
  seedPassword: process.env.SEED_PASSWORD ?? "",
  db: {
    client: (process.env.DB_CLIENT ?? "sqlite") as "mysql" | "sqlite",
    file: process.env.DB_FILE ?? path.join("data", "nexora_ti.db"),
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "",
    password: process.env.DB_PASSWORD ?? "",
    name: process.env.DB_NAME ?? "nexora_ti",
  },
};

if (env.isProduction && env.sessionSecret.length < 32) {
  throw new Error("SESSION_SECRET precisa ter pelo menos 32 caracteres em produção");
}

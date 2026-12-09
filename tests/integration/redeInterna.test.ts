import express from "express";
import request from "supertest";
import { redeInterna } from "../../src/middlewares/redeInterna";

/** RNF07: VLANs 10, 20, 30 e 50 entram; VLAN 60 (visitantes) é bloqueada. */
function appComIp(ip: string) {
  const app = express();
  app.use((req, _res, next) => {
    Object.defineProperty(req, "ip", { value: ip });
    next();
  });
  app.use(redeInterna(["192.168.10.0/24", "192.168.20.0/24", "192.168.30.0/24", "192.168.50.0/24"]));
  app.get("/", (_req, res) => res.send("ok"));
  return app;
}

describe("Rede interna (RNF07 / N03)", () => {
  it.each(["192.168.10.25", "192.168.20.3", "192.168.30.40", "192.168.50.9", "127.0.0.1", "::ffff:192.168.10.7"])("libera %s", async (ip) => {
    expect((await request(appComIp(ip)).get("/")).status).toBe(200);
  });

  it.each(["192.168.60.15", "10.0.0.8", "200.10.20.30"])("bloqueia %s", async (ip) => {
    expect((await request(appComIp(ip)).get("/")).status).toBe(403);
  });
});

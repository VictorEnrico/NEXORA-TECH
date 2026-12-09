import express from "express";
import session from "express-session";
import path from "path";
import { env } from "./config/env";
import { Container } from "./container";
import { carregarUsuario } from "./middlewares/auth";
import { csrf } from "./middlewares/csrf";
import { naoEncontrado, tratarErros } from "./middlewares/erros";
import { redeInterna } from "./middlewares/redeInterna";
import { pode, Permissao } from "./models/Perfil";
import { createRoutes } from "./routes";
import { viewHelpers } from "./utils/viewHelpers";

export interface AppOptions {
  redesPermitidas?: string[];
  sessionSecret?: string;
}

/** Monta o app Express: segurança → sessão → views → rotas MVC → erros. */
export function createApp(container: Container, opts: AppOptions = {}) {
  const app = express();
  app.disable("x-powered-by");
  if (env.trustProxy) app.set("trust proxy", 1);
  app.set("view engine", "ejs");
  app.set("views", path.join(__dirname, "views"));

  app.use(redeInterna(opts.redesPermitidas ?? env.allowedNetworks)); // RNF07
  app.use((_req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "same-origin",
      "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; form-action 'self'; frame-ancestors 'none'",
    });
    next();
  });

  // Site institucional (público dentro da rede interna) e arquivos estáticos do sistema
  app.use(express.static(path.join(__dirname, "..", "public"), { maxAge: env.isProduction ? "1h" : 0 }));

  app.use(express.urlencoded({ extended: true, limit: "100kb" }));
  app.use(express.json({ limit: "100kb" }));
  app.use(
    session({
      name: "nexora.sid",
      secret: opts.sessionSecret ?? (env.sessionSecret || "dev-apenas-troque-em-producao"),
      resave: false,
      saveUninitialized: false,
      rolling: true,
      cookie: { httpOnly: true, sameSite: "lax", secure: "auto", maxAge: 8 * 60 * 60 * 1000 },
    }),
  );
  app.use(carregarUsuario(container.services.auth));
  app.use(csrf);
  app.use((req, res, next) => {
    Object.assign(res.locals, viewHelpers);
    res.locals.caminho = req.path;
    res.locals.pode = (p: Permissao) => pode(req.session.usuario?.perfil, p);
    res.locals.flash = req.session.flash ?? null;
    delete req.session.flash;
    next();
  });

  app.use(createRoutes(container.services));
  app.use(naoEncontrado);
  app.use(tratarErros);
  return app;
}

import { NextFunction, Request, Response } from "express";
import { ForbiddenError } from "../models/errors";
import { pode, Permissao } from "../models/Perfil";
import { AuthService } from "../services/AuthService";
import { querJson } from "../controllers/helpers";

/** Carrega o usuário da sessão a cada requisição (pega desativações e trocas de perfil na hora). */
export function carregarUsuario(auth: AuthService) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const id = req.session.usuario?.id_usuario;
    if (id) {
      const u = await auth.recarregar(id);
      if (u) req.session.usuario = u;
      else delete req.session.usuario;
    }
    res.locals.usuario = req.session.usuario ?? null;
    next();
  };
}

export function exigirLogin(req: Request, res: Response, next: NextFunction) {
  if (req.session.usuario) return next();
  if (querJson(req)) return res.status(401).json({ erro: "Faça login para continuar" });
  res.redirect(303, `/login?volta=${encodeURIComponent(req.originalUrl)}`);
}

/** RNF05: cada perfil só acessa o que lhe cabe; o resto recebe 403. */
export function exigir(permissao: Permissao) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!pode(req.session.usuario?.perfil, permissao)) return next(new ForbiddenError());
    next();
  };
}

import { NextFunction, Request, Response } from "express";
import { isUniqueViolation } from "../database/Database";
import { DomainError, NotFoundError } from "../models/errors";
import { querJson } from "../controllers/helpers";

export function naoEncontrado(_req: Request, _res: Response, next: NextFunction) {
  next(new NotFoundError("Página"));
}

export function tratarErros(err: unknown, req: Request, res: Response, _next: NextFunction) {
  let status = 500;
  let mensagem = "Erro interno. A equipe de TI foi avisada.";
  let campos: Record<string, string> = {};
  if (err instanceof DomainError) {
    status = err.status;
    mensagem = err.message;
    campos = err.campos;
  } else if (isUniqueViolation(err)) {
    status = 409;
    mensagem = "Registro duplicado";
  } else if ((err as { type?: string })?.type === "entity.parse.failed") {
    status = 400;
    mensagem = "JSON inválido";
  } else {
    console.error(err);
  }
  res.status(status);
  if (querJson(req)) return res.json({ erro: mensagem, campos });
  res.render("erro", { titulo: `Erro ${status}`, status, mensagem });
}

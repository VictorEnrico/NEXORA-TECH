import crypto from "crypto";
import { NextFunction, Request, Response } from "express";
import { ForbiddenError } from "../models/errors";

/**
 * Token CSRF por sessão para formulários HTML. Requisições JSON não precisam do token:
 * o navegador não envia application/json entre origens sem CORS, e o cookie é SameSite=Lax.
 */
export function csrf(req: Request, res: Response, next: NextFunction) {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString("hex");
  res.locals.csrf = req.session.csrf;
  if (["GET", "HEAD", "OPTIONS"].includes(req.method) || req.is("application/json")) return next();
  const enviado = String((req.body as Record<string, unknown> | undefined)?._csrf ?? req.get("x-csrf-token") ?? "");
  const a = Buffer.from(enviado);
  const b = Buffer.from(req.session.csrf);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(new ForbiddenError("Formulário expirado. Recarregue a página e tente de novo."));
  }
  next();
}

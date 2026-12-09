import { Request, Response } from "express";
import { DomainError } from "../models/errors";

/** O cliente quer JSON (API/testes) em vez de HTML? */
export function querJson(req: Request): boolean {
  return !!req.is("application/json") || req.accepts(["html", "json"]) === "json";
}

export function flash(req: Request, texto: string, tipo: "sucesso" | "erro" = "sucesso"): void {
  req.session.flash = { tipo, texto };
}

export interface Resultado {
  redirect: string;
  mensagem: string;
  status?: number;
  dados?: unknown;
}

/**
 * Trata o envio de um formulário de forma igual em todos os controllers:
 * - sucesso: JSON com status (201 em criações) ou redirect 303 com mensagem;
 * - erro de validação/regra/conflito: JSON com o status do erro ou o formulário de novo, com os erros por campo.
 * 403 e 404 seguem para o tratador geral.
 */
export async function formulario(
  req: Request,
  res: Response,
  executar: () => Promise<Resultado>,
  emErro: (erro: DomainError) => unknown,
): Promise<void> {
  try {
    const r = await executar();
    if (querJson(req)) {
      res.status(r.status ?? 200).json(r.dados ?? { mensagem: r.mensagem });
      return;
    }
    flash(req, r.mensagem);
    res.redirect(303, r.redirect);
  } catch (err) {
    if (!(err instanceof DomainError) || err.status === 403 || err.status === 404) throw err;
    res.status(err.status);
    if (querJson(req)) {
      res.json({ erro: err.message, campos: err.campos });
      return;
    }
    await emErro(err);
  }
}

/** Para ações curtas (botões) que sempre voltam para a mesma página. */
export async function acao(req: Request, res: Response, voltar: string, executar: () => Promise<{ mensagem: string; dados?: unknown }>) {
  await formulario(
    req,
    res,
    async () => ({ ...(await executar()), redirect: voltar }),
    (e) => {
      flash(req, e.message, "erro");
      res.status(303).redirect(voltar);
    },
  );
}

export function body(req: Request): Record<string, unknown> {
  return (req.body ?? {}) as Record<string, unknown>;
}

export function query(req: Request): Record<string, unknown> {
  return req.query as Record<string, unknown>;
}

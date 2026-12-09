import { isUniqueViolation } from "../database/Database";
import { ConflictError, NotFoundError } from "../models/errors";

/** Converte violação de UNIQUE do banco em 409 (RNF12 garante a regra mesmo em corrida). */
export async function comConflito<T>(fn: () => Promise<T>, mensagem: string, campo?: string): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (isUniqueViolation(err)) throw new ConflictError(mensagem, campo ? { [campo]: mensagem } : {});
    throw err;
  }
}

export function existe<T>(valor: T | undefined, recurso: string): T {
  if (valor === undefined || valor === null) throw new NotFoundError(recurso);
  return valor;
}

export function idValido(valor: unknown): number {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < 1) throw new NotFoundError();
  return n;
}

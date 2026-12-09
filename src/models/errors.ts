/** Erros de domínio. Cada um vira um status HTTP no tratador de erros. */
export class DomainError extends Error {
  readonly status: number = 422;
  constructor(message: string, readonly campos: Record<string, string> = {}) {
    super(message);
    this.name = new.target.name;
  }
}

/** Dados de entrada inválidos (422) */
export class ValidationError extends DomainError {}

/** Regra de negócio violada, como fechar um chamado que não foi resolvido (422) */
export class BusinessRuleError extends DomainError {}

export class NotFoundError extends DomainError {
  override readonly status = 404;
  constructor(recurso = "Registro") {
    super(`${recurso} não encontrado`);
  }
}

export class ForbiddenError extends DomainError {
  override readonly status = 403;
  constructor(message = "Você não tem permissão para acessar este recurso") {
    super(message);
  }
}

export class UnauthorizedError extends DomainError {
  override readonly status = 401;
}

/** Conflito com dado existente, como CPF ou IP já em uso (409) */
export class ConflictError extends DomainError {
  override readonly status = 409;
}

/** Acumula erros de campos e lança um único ValidationError. */
export class Validador {
  private erros: Record<string, string> = {};

  erro(campo: string, mensagem: string): void {
    if (!this.erros[campo]) this.erros[campo] = mensagem;
  }

  texto(campo: string, valor: unknown, rotulo: string, opts: { min?: number; max: number; opcional?: boolean }): string | null {
    const s = typeof valor === "string" ? valor.trim() : valor == null ? "" : String(valor).trim();
    if (!s) {
      if (!opts.opcional) this.erro(campo, `${rotulo} é obrigatório`);
      return null;
    }
    if (opts.min && s.length < opts.min) this.erro(campo, `${rotulo} precisa de pelo menos ${opts.min} caracteres`);
    if (s.length > opts.max) this.erro(campo, `${rotulo} pode ter no máximo ${opts.max} caracteres`);
    return s;
  }

  inteiro(campo: string, valor: unknown, rotulo: string, opts: { min?: number; max?: number; opcional?: boolean } = {}): number | null {
    if (valor === undefined || valor === null || valor === "") {
      if (!opts.opcional) this.erro(campo, `${rotulo} é obrigatório`);
      return null;
    }
    const n = Number(valor);
    if (!Number.isInteger(n)) {
      this.erro(campo, `${rotulo} inválido`);
      return null;
    }
    if ((opts.min !== undefined && n < opts.min) || (opts.max !== undefined && n > opts.max)) {
      this.erro(campo, `${rotulo} deve estar entre ${opts.min} e ${opts.max}`);
    }
    return n;
  }

  opcao<T extends string>(campo: string, valor: unknown, rotulo: string, opcoes: readonly T[], opcional = false): T | null {
    if (valor === undefined || valor === null || valor === "") {
      if (!opcional) this.erro(campo, `${rotulo} é obrigatório`);
      return null;
    }
    if (!opcoes.includes(valor as T)) {
      this.erro(campo, `${rotulo} inválido`);
      return null;
    }
    return valor as T;
  }

  tentar<T>(campo: string, fn: () => T): T | null {
    try {
      return fn();
    } catch (e) {
      this.erro(campo, (e as Error).message);
      return null;
    }
  }

  verificar(mensagem = "Confira os campos destacados"): void {
    if (Object.keys(this.erros).length) throw new ValidationError(mensagem, this.erros);
  }
}

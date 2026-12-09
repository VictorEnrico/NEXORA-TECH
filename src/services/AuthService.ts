import bcrypt from "bcryptjs";
import { BusinessRuleError, DomainError, UnauthorizedError, ValidationError } from "../models/errors";
import { BCRYPT_CUSTO, estaBloqueado, MAX_TENTATIVAS, MINUTOS_BLOQUEIO, UsuarioLogado, validarSenha } from "../models/Usuario";
import { UsuarioRepository } from "../repositories/UsuarioRepository";
import { agora, formatarData } from "../utils/datas";

export class ContaBloqueadaError extends DomainError {
  override readonly status = 429;
}

// Hash usado quando o login não existe, para o tempo de resposta não revelar quais logins são válidos
const HASH_FALSO = bcrypt.hashSync("nexora-login-inexistente", BCRYPT_CUSTO);

export class AuthService {
  constructor(private usuarios: UsuarioRepository, private relogio: () => Date = () => new Date()) {}

  /** RNF04: bcrypt com custo mínimo 10 (gera $2b$). */
  static hash(senha: string): Promise<string> {
    return bcrypt.hash(senha, BCRYPT_CUSTO);
  }

  /** RF01 com RNF06: 5 erros seguidos bloqueiam por 15 min, mesmo que a 6ª senha esteja certa. */
  async login(login: unknown, senha: unknown): Promise<UsuarioLogado> {
    const l = typeof login === "string" ? login.trim() : "";
    const s = typeof senha === "string" ? senha : "";
    if (!l || !s) throw new ValidationError("Informe login e senha", { ...(!l && { login: "Informe o login" }), ...(!s && { senha: "Informe a senha" }) });

    const u = await this.usuarios.buscarPorLogin(l);
    if (!u) {
      await bcrypt.compare(s, HASH_FALSO);
      throw new UnauthorizedError("Login ou senha inválidos");
    }
    const agoraDate = this.relogio();
    if (estaBloqueado(u, agoraDate)) {
      throw new ContaBloqueadaError(`Conta bloqueada por excesso de tentativas. Tente de novo depois de ${formatarData(u.bloqueado_ate)}.`);
    }
    const confere = await bcrypt.compare(s, u.senha_hash);
    if (!confere) {
      const tentativas = u.tentativas_falhas + 1;
      if (tentativas >= MAX_TENTATIVAS) {
        const ate = agora(new Date(agoraDate.getTime() + MINUTOS_BLOQUEIO * 60_000));
        await this.usuarios.registrarFalha(u.id_usuario, 0, ate);
        throw new ContaBloqueadaError(`Senha incorreta. A conta foi bloqueada por ${MINUTOS_BLOQUEIO} minutos.`);
      }
      await this.usuarios.registrarFalha(u.id_usuario, tentativas, null);
      throw new UnauthorizedError("Login ou senha inválidos");
    }
    if (!u.ativo || !u.funcionario_ativo) throw new UnauthorizedError("Usuário desativado. Procure a TI.");
    await this.usuarios.zerarFalhas(u.id_usuario);
    return {
      id_usuario: u.id_usuario,
      id_funcionario: u.id_funcionario,
      id_departamento: u.id_departamento,
      nome: u.nome,
      login: u.login,
      perfil: u.perfil,
    };
  }

  /** Recarrega o usuário da sessão; devolve undefined se ele foi desativado. */
  async recarregar(idUsuario: number): Promise<UsuarioLogado | undefined> {
    const u = await this.usuarios.buscar(idUsuario);
    if (!u || !u.ativo || !u.funcionario_ativo) return undefined;
    return { id_usuario: u.id_usuario, id_funcionario: u.id_funcionario, id_departamento: u.id_departamento, nome: u.nome, login: u.login, perfil: u.perfil };
  }

  /** RF03: o próprio usuário redefine a senha, confirmando a atual. */
  async alterarSenha(idUsuario: number, entrada: Record<string, unknown>): Promise<void> {
    const u = await this.usuarios.buscar(idUsuario);
    if (!u) throw new UnauthorizedError("Sessão inválida");
    const atual = typeof entrada.senha_atual === "string" ? entrada.senha_atual : "";
    if (!(await bcrypt.compare(atual, u.senha_hash))) {
      throw new ValidationError("Senha atual incorreta", { senha_atual: "Senha atual incorreta" });
    }
    const nova = validarSenha(entrada.nova_senha, "nova_senha");
    if (nova !== entrada.confirmacao) throw new ValidationError("A confirmação não confere", { confirmacao: "A confirmação não confere" });
    if (await bcrypt.compare(nova, u.senha_hash)) throw new BusinessRuleError("A nova senha precisa ser diferente da atual", { nova_senha: "Use uma senha diferente da atual" });
    await this.usuarios.atualizarSenha(idUsuario, await AuthService.hash(nova));
  }
}

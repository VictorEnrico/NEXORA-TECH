import { Validador } from "./errors";
import { PERFIS, Perfil } from "./Perfil";

export interface Usuario {
  id_usuario: number;
  id_funcionario: number;
  login: string;
  senha_hash: string;
  perfil: Perfil;
  ativo: number;
  tentativas_falhas: number;
  bloqueado_ate: string | null;
}

/** RNF06: 5 tentativas erradas seguidas bloqueiam a conta por 15 minutos. */
export const MAX_TENTATIVAS = 5;
export const MINUTOS_BLOQUEIO = 15;
/** RNF04: custo mínimo do bcrypt */
export const BCRYPT_CUSTO = 10;

export function estaBloqueado(u: Pick<Usuario, "bloqueado_ate">, agora: Date): boolean {
  return !!u.bloqueado_ate && new Date(u.bloqueado_ate.replace(" ", "T")) > agora;
}

/** Política de senha: 8 a 72 caracteres (limite do bcrypt), com letra e número. */
export function validarSenha(senha: unknown, campo = "senha"): string {
  const v = new Validador();
  const s = typeof senha === "string" ? senha : "";
  if (s.length < 8) v.erro(campo, "A senha precisa de pelo menos 8 caracteres");
  else if (Buffer.byteLength(s) > 72) v.erro(campo, "A senha pode ter no máximo 72 caracteres");
  else if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) v.erro(campo, "A senha precisa ter letras e números");
  v.verificar("Senha fora da política");
  return s;
}

export interface DadosUsuario {
  id_funcionario: number;
  login: string;
  perfil: Perfil;
}

export function validarUsuario(entrada: Record<string, unknown>, { exigirFuncionario = true } = {}): DadosUsuario {
  const v = new Validador();
  const id_funcionario = exigirFuncionario ? v.inteiro("id_funcionario", entrada.id_funcionario, "Funcionário", { min: 1 }) : 0;
  const login = v.texto("login", entrada.login, "Login", { min: 3, max: 40 });
  if (login && !/^[a-z0-9._-]+$/i.test(login)) v.erro("login", "Use apenas letras, números, ponto, hífen e sublinhado");
  const perfil = v.opcao("perfil", entrada.perfil, "Perfil", PERFIS);
  v.verificar();
  return { id_funcionario: id_funcionario!, login: login!.toLowerCase(), perfil: perfil! };
}

/** Quem está logado — guardado na sessão e recarregado do banco a cada requisição. */
export interface UsuarioLogado {
  id_usuario: number;
  id_funcionario: number;
  id_departamento: number;
  nome: string;
  login: string;
  perfil: Perfil;
}

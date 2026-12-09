import { Database } from "../database/Database";
import { Perfil } from "../models/Perfil";
import { Usuario } from "../models/Usuario";

export interface UsuarioDetalhe extends Usuario {
  nome: string;
  email: string;
  id_departamento: number;
  departamento: string;
  funcionario_ativo: number;
}

const SELECT = `SELECT u.*, f.nome, f.email, f.id_departamento, f.ativo AS funcionario_ativo, d.nome AS departamento
  FROM USUARIO_SISTEMA u
  JOIN FUNCIONARIO f ON f.id_funcionario = u.id_funcionario
  JOIN DEPARTAMENTO d ON d.id_departamento = f.id_departamento`;

export class UsuarioRepository {
  constructor(private db: Database) {}

  listar(): Promise<UsuarioDetalhe[]> {
    return this.db.query<UsuarioDetalhe>(`${SELECT} ORDER BY f.nome`);
  }

  buscar(id: number): Promise<UsuarioDetalhe | undefined> {
    return this.db.queryOne<UsuarioDetalhe>(`${SELECT} WHERE u.id_usuario = ?`, [id]);
  }

  buscarPorLogin(login: string): Promise<UsuarioDetalhe | undefined> {
    return this.db.queryOne<UsuarioDetalhe>(`${SELECT} WHERE u.login = ?`, [login.trim().toLowerCase()]);
  }

  buscarPorFuncionario(idFuncionario: number): Promise<Usuario | undefined> {
    return this.db.queryOne<Usuario>("SELECT * FROM USUARIO_SISTEMA WHERE id_funcionario = ?", [idFuncionario]);
  }

  async criar(u: { id_funcionario: number; login: string; senha_hash: string; perfil: Perfil }): Promise<number> {
    const r = await this.db.execute(
      "INSERT INTO USUARIO_SISTEMA (id_funcionario, login, senha_hash, perfil, ativo, tentativas_falhas) VALUES (?, ?, ?, ?, 1, 0)",
      [u.id_funcionario, u.login, u.senha_hash, u.perfil],
    );
    return r.insertId;
  }

  async atualizar(id: number, u: { login: string; perfil: Perfil; ativo: boolean }): Promise<void> {
    await this.db.execute("UPDATE USUARIO_SISTEMA SET login = ?, perfil = ?, ativo = ? WHERE id_usuario = ?", [
      u.login,
      u.perfil,
      u.ativo ? 1 : 0,
      id,
    ]);
  }

  async atualizarSenha(id: number, senhaHash: string): Promise<void> {
    await this.db.execute("UPDATE USUARIO_SISTEMA SET senha_hash = ?, tentativas_falhas = 0, bloqueado_ate = NULL WHERE id_usuario = ?", [
      senhaHash,
      id,
    ]);
  }

  async registrarFalha(id: number, tentativas: number, bloqueadoAte: string | null): Promise<void> {
    await this.db.execute("UPDATE USUARIO_SISTEMA SET tentativas_falhas = ?, bloqueado_ate = ? WHERE id_usuario = ?", [
      tentativas,
      bloqueadoAte,
      id,
    ]);
  }

  async zerarFalhas(id: number): Promise<void> {
    await this.db.execute("UPDATE USUARIO_SISTEMA SET tentativas_falhas = 0, bloqueado_ate = NULL WHERE id_usuario = ?", [id]);
  }

  async desativarPorFuncionario(idFuncionario: number, db = this.db): Promise<void> {
    await db.execute("UPDATE USUARIO_SISTEMA SET ativo = 0 WHERE id_funcionario = ?", [idFuncionario]);
  }
}

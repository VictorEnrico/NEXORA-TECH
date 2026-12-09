import { Database } from "../database/Database";
import { DadosFuncionario, Funcionario } from "../models/Funcionario";

export interface FuncionarioDetalhe extends Funcionario {
  departamento: string;
  andar: number;
  id_usuario: number | null;
  login: string | null;
  perfil: string | null;
}

const SELECT = `SELECT f.id_funcionario, f.nome, f.cpf, f.email, f.cargo, f.id_departamento, f.ativo,
  d.nome AS departamento, d.andar, u.id_usuario, u.login, u.perfil
  FROM FUNCIONARIO f
  JOIN DEPARTAMENTO d ON d.id_departamento = f.id_departamento
  LEFT JOIN USUARIO_SISTEMA u ON u.id_funcionario = f.id_funcionario`;

export class FuncionarioRepository {
  constructor(private db: Database) {}

  listar(filtro: { busca?: string; id_departamento?: number } = {}): Promise<FuncionarioDetalhe[]> {
    const where: string[] = [];
    const params: (string | number)[] = [];
    if (filtro.busca) {
      where.push("(f.nome LIKE ? OR f.email LIKE ? OR f.cpf LIKE ?)");
      const b = `%${filtro.busca}%`;
      params.push(b, b, `%${filtro.busca.replace(/\D/g, "") || filtro.busca}%`);
    }
    if (filtro.id_departamento) {
      where.push("f.id_departamento = ?");
      params.push(filtro.id_departamento);
    }
    return this.db.query<FuncionarioDetalhe>(`${SELECT} ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY f.nome`, params);
  }

  buscar(id: number, db = this.db): Promise<FuncionarioDetalhe | undefined> {
    return db.queryOne<FuncionarioDetalhe>(`${SELECT} WHERE f.id_funcionario = ?`, [id]);
  }

  buscarPorCpfOuEmail(cpf: string, email: string): Promise<Funcionario[]> {
    return this.db.query<Funcionario>("SELECT * FROM FUNCIONARIO WHERE cpf = ? OR email = ?", [cpf, email]);
  }

  /** Funcionários ativos com usuário TECNICO ou ADMIN (quem pode assumir chamados). */
  listarTecnicos(): Promise<{ id_funcionario: number; nome: string }[]> {
    return this.db.query(
      `SELECT f.id_funcionario, f.nome FROM FUNCIONARIO f JOIN USUARIO_SISTEMA u ON u.id_funcionario = f.id_funcionario
       WHERE f.ativo = 1 AND u.ativo = 1 AND u.perfil IN ('TECNICO', 'ADMIN') ORDER BY f.nome`,
    );
  }

  /** Funcionários ativos que ainda não têm usuário (cada funcionário tem no máximo um). */
  listarSemUsuario(): Promise<{ id_funcionario: number; nome: string }[]> {
    return this.db.query(
      `SELECT f.id_funcionario, f.nome FROM FUNCIONARIO f LEFT JOIN USUARIO_SISTEMA u ON u.id_funcionario = f.id_funcionario
       WHERE f.ativo = 1 AND u.id_usuario IS NULL ORDER BY f.nome`,
    );
  }

  async criar(f: DadosFuncionario): Promise<number> {
    const r = await this.db.execute(
      "INSERT INTO FUNCIONARIO (nome, cpf, email, cargo, id_departamento, ativo) VALUES (?, ?, ?, ?, ?, 1)",
      [f.nome, f.cpf, f.email, f.cargo, f.id_departamento],
    );
    return r.insertId;
  }

  async atualizar(id: number, f: DadosFuncionario): Promise<void> {
    await this.db.execute("UPDATE FUNCIONARIO SET nome = ?, cpf = ?, email = ?, cargo = ?, id_departamento = ? WHERE id_funcionario = ?", [
      f.nome,
      f.cpf,
      f.email,
      f.cargo,
      f.id_departamento,
      id,
    ]);
  }

  async definirAtivo(id: number, ativo: boolean, db = this.db): Promise<void> {
    await db.execute("UPDATE FUNCIONARIO SET ativo = ? WHERE id_funcionario = ?", [ativo ? 1 : 0, id]);
  }
}

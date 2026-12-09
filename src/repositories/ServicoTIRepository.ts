import { Database } from "../database/Database";
import { DadosServicoTI, ServicoTI } from "../models/ServicoTI";

export interface ServicoTIDetalhe extends ServicoTI {
  departamento: string;
}

const SELECT = `SELECT s.*, d.nome AS departamento FROM SERVICO_TI s JOIN DEPARTAMENTO d ON d.id_departamento = s.id_departamento`;

export class ServicoTIRepository {
  constructor(private db: Database) {}

  listar(somenteAtivos = false): Promise<ServicoTIDetalhe[]> {
    return this.db.query<ServicoTIDetalhe>(`${SELECT} ${somenteAtivos ? "WHERE s.ativo = 1" : ""} ORDER BY s.nome`);
  }

  buscar(id: number): Promise<ServicoTIDetalhe | undefined> {
    return this.db.queryOne<ServicoTIDetalhe>(`${SELECT} WHERE s.id_servico = ?`, [id]);
  }

  async criar(s: DadosServicoTI): Promise<number> {
    const r = await this.db.execute("INSERT INTO SERVICO_TI (nome, descricao, id_departamento, criticidade, ativo) VALUES (?, ?, ?, ?, 1)", [
      s.nome,
      s.descricao,
      s.id_departamento,
      s.criticidade,
    ]);
    return r.insertId;
  }

  async atualizar(id: number, s: DadosServicoTI & { ativo: boolean }): Promise<void> {
    await this.db.execute("UPDATE SERVICO_TI SET nome = ?, descricao = ?, id_departamento = ?, criticidade = ?, ativo = ? WHERE id_servico = ?", [
      s.nome,
      s.descricao,
      s.id_departamento,
      s.criticidade,
      s.ativo ? 1 : 0,
      id,
    ]);
  }
}

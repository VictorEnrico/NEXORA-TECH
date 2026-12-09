import { Database, Param } from "../database/Database";
import { DadosChamado, Prioridade, StatusChamado } from "../models/Chamado";

export interface ChamadoDetalhe extends DadosChamado {
  id_chamado: number;
  solicitante: string;
  departamento: string;
  id_departamento: number;
  tecnico: string | null;
  dispositivo: string | null;
}

export interface FiltroFila {
  status?: StatusChamado;
  prioridade?: Prioridade;
  id_tecnico?: number;
  semTecnico?: boolean;
}

const SELECT = `SELECT c.*, s.nome AS solicitante, dp.nome AS departamento, dp.id_departamento, t.nome AS tecnico, d.nome AS dispositivo
  FROM CHAMADO c
  JOIN FUNCIONARIO s ON s.id_funcionario = c.id_solicitante
  JOIN DEPARTAMENTO dp ON dp.id_departamento = s.id_departamento
  LEFT JOIN FUNCIONARIO t ON t.id_funcionario = c.id_tecnico
  LEFT JOIN DISPOSITIVO_REDE d ON d.id_dispositivo = c.id_dispositivo`;

/** RNF12: não existe método de exclusão — chamados nunca são apagados. */
export class ChamadoRepository {
  constructor(private db: Database) {}

  async criar(c: DadosChamado, db = this.db): Promise<number> {
    const r = await db.execute(
      `INSERT INTO CHAMADO (assunto, descricao, id_solicitante, id_tecnico, id_dispositivo, prioridade, status, data_abertura, data_resolucao, data_fechamento)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [c.assunto, c.descricao, c.id_solicitante, c.id_tecnico, c.id_dispositivo, c.prioridade, c.status, c.data_abertura, c.data_resolucao, c.data_fechamento],
    );
    return r.insertId;
  }

  buscar(id: number, db = this.db): Promise<ChamadoDetalhe | undefined> {
    return db.queryOne<ChamadoDetalhe>(`${SELECT} WHERE c.id_chamado = ?`, [id]);
  }

  async salvar(c: DadosChamado & { id_chamado: number }, db = this.db): Promise<void> {
    await db.execute(
      `UPDATE CHAMADO SET id_tecnico = ?, prioridade = ?, status = ?, data_resolucao = ?, data_fechamento = ?
       WHERE id_chamado = ? AND status <> 'FECHADO'`,
      [c.id_tecnico, c.prioridade, c.status, c.data_resolucao, c.data_fechamento, c.id_chamado],
    );
  }

  /** RF17: histórico dos chamados de um solicitante. */
  listarPorSolicitante(idFuncionario: number): Promise<ChamadoDetalhe[]> {
    return this.db.query<ChamadoDetalhe>(`${SELECT} WHERE c.id_solicitante = ? ORDER BY c.data_abertura DESC, c.id_chamado DESC`, [idFuncionario]);
  }

  listarFila(f: FiltroFila): Promise<ChamadoDetalhe[]> {
    const where: string[] = [];
    const params: Param[] = [];
    if (f.status) {
      where.push("c.status = ?");
      params.push(f.status);
    } else {
      where.push("c.status <> 'FECHADO'");
    }
    if (f.prioridade) {
      where.push("c.prioridade = ?");
      params.push(f.prioridade);
    }
    if (f.id_tecnico) {
      where.push("c.id_tecnico = ?");
      params.push(f.id_tecnico);
    }
    if (f.semTecnico) where.push("c.id_tecnico IS NULL");
    const ordemPrioridade = "CASE c.prioridade WHEN 'CRITICA' THEN 0 WHEN 'ALTA' THEN 1 WHEN 'MEDIA' THEN 2 WHEN 'BAIXA' THEN 3 ELSE 4 END";
    return this.db.query<ChamadoDetalhe>(`${SELECT} WHERE ${where.join(" AND ")} ORDER BY ${ordemPrioridade}, c.data_abertura LIMIT 500`, params);
  }

  listarPorDispositivo(idDispositivo: number): Promise<ChamadoDetalhe[]> {
    return this.db.query<ChamadoDetalhe>(`${SELECT} WHERE c.id_dispositivo = ? ORDER BY c.data_abertura DESC`, [idDispositivo]);
  }

  contarPorStatus(idSolicitante?: number): Promise<{ status: StatusChamado; total: number }[]> {
    return idSolicitante
      ? this.db.query("SELECT status, COUNT(*) AS total FROM CHAMADO WHERE id_solicitante = ? GROUP BY status", [idSolicitante])
      : this.db.query("SELECT status, COUNT(*) AS total FROM CHAMADO GROUP BY status");
  }

  // RF18: serviços de TI afetados pelo chamado
  listarServicos(idChamado: number): Promise<{ id_servico: number; nome: string; criticidade: string }[]> {
    return this.db.query(
      `SELECT s.id_servico, s.nome, s.criticidade FROM CHAMADO_SERVICO cs JOIN SERVICO_TI s ON s.id_servico = cs.id_servico
       WHERE cs.id_chamado = ? ORDER BY s.nome`,
      [idChamado],
    );
  }

  async vincularServico(idChamado: number, idServico: number): Promise<void> {
    await this.db.execute("INSERT INTO CHAMADO_SERVICO (id_chamado, id_servico) VALUES (?, ?)", [idChamado, idServico]);
  }

  async desvincularServico(idChamado: number, idServico: number): Promise<void> {
    await this.db.execute("DELETE FROM CHAMADO_SERVICO WHERE id_chamado = ? AND id_servico = ?", [idChamado, idServico]);
  }
}

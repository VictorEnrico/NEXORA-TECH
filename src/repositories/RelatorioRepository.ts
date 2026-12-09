import { Database, Param } from "../database/Database";

export interface FiltroRelatorio {
  inicio: string; // AAAA-MM-DD
  fim: string; // AAAA-MM-DD (inclusivo)
  id_departamento?: number;
  prioridade?: string;
}

/**
 * Consultas do RF22. Rodam sobre as tabelas operacionais com as mesmas dimensões do
 * modelo dimensional (tempo, departamento, prioridade, dispositivo).
 */
export class RelatorioRepository {
  constructor(private db: Database) {}

  private filtroChamados(f: FiltroRelatorio): { sql: string; params: Param[] } {
    const where = ["c.data_abertura >= ?", "c.data_abertura <= ?"];
    const params: Param[] = [`${f.inicio} 00:00:00`, `${f.fim} 23:59:59`];
    if (f.id_departamento) {
      where.push("s.id_departamento = ?");
      params.push(f.id_departamento);
    }
    if (f.prioridade) {
      where.push("c.prioridade = ?");
      params.push(f.prioridade);
    }
    return { sql: where.join(" AND "), params };
  }

  chamadosPorDepartamento(f: FiltroRelatorio): Promise<{ departamento: string; total: number }[]> {
    const { sql, params } = this.filtroChamados(f);
    return this.db.query(
      `SELECT dp.nome AS departamento, COUNT(*) AS total FROM CHAMADO c
       JOIN FUNCIONARIO s ON s.id_funcionario = c.id_solicitante JOIN DEPARTAMENTO dp ON dp.id_departamento = s.id_departamento
       WHERE ${sql} GROUP BY dp.nome ORDER BY total DESC, dp.nome`,
      params,
    );
  }

  chamadosPorPrioridade(f: FiltroRelatorio): Promise<{ prioridade: string | null; total: number }[]> {
    const { sql, params } = this.filtroChamados(f);
    return this.db.query(
      `SELECT c.prioridade, COUNT(*) AS total FROM CHAMADO c JOIN FUNCIONARIO s ON s.id_funcionario = c.id_solicitante
       WHERE ${sql} GROUP BY c.prioridade`,
      params,
    );
  }

  chamadosPorStatus(f: FiltroRelatorio): Promise<{ status: string; total: number }[]> {
    const { sql, params } = this.filtroChamados(f);
    return this.db.query(
      `SELECT c.status, COUNT(*) AS total FROM CHAMADO c JOIN FUNCIONARIO s ON s.id_funcionario = c.id_solicitante
       WHERE ${sql} GROUP BY c.status`,
      params,
    );
  }

  /** Chamados resolvidos no recorte, para calcular o tempo de resolução. */
  chamadosResolvidos(f: FiltroRelatorio): Promise<{ prioridade: string | null; data_abertura: string; data_resolucao: string }[]> {
    const { sql, params } = this.filtroChamados(f);
    return this.db.query(
      `SELECT c.prioridade, c.data_abertura, c.data_resolucao FROM CHAMADO c JOIN FUNCIONARIO s ON s.id_funcionario = c.id_solicitante
       WHERE ${sql} AND c.data_resolucao IS NOT NULL`,
      params,
    );
  }

  /** Custo de manutenção por dispositivo, no período (pela data da manutenção). */
  custoPorDispositivo(f: FiltroRelatorio): Promise<{ id_dispositivo: number; dispositivo: string; departamento: string; manutencoes: number; custo_total: number }[]> {
    const where = ["m.data_manutencao >= ?", "m.data_manutencao <= ?"];
    const params: Param[] = [f.inicio, f.fim];
    if (f.id_departamento) {
      where.push("d.id_departamento = ?");
      params.push(f.id_departamento);
    }
    return this.db.query(
      `SELECT d.id_dispositivo, d.nome AS dispositivo, dp.nome AS departamento, COUNT(*) AS manutencoes, SUM(m.custo) AS custo_total
       FROM MANUTENCAO m JOIN DISPOSITIVO_REDE d ON d.id_dispositivo = m.id_dispositivo
       JOIN DEPARTAMENTO dp ON dp.id_departamento = d.id_departamento
       WHERE ${where.join(" AND ")} GROUP BY d.id_dispositivo, d.nome, dp.nome ORDER BY custo_total DESC`,
      params,
    );
  }
}

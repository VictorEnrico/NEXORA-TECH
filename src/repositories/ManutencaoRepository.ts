import { Database } from "../database/Database";
import { DadosManutencao, Manutencao } from "../models/Manutencao";

export interface ManutencaoDetalhe extends Manutencao {
  tecnico: string;
  dispositivo: string;
}

const SELECT = `SELECT m.*, f.nome AS tecnico, d.nome AS dispositivo
  FROM MANUTENCAO m
  JOIN FUNCIONARIO f ON f.id_funcionario = m.id_tecnico
  JOIN DISPOSITIVO_REDE d ON d.id_dispositivo = m.id_dispositivo`;

/** RNF12: sem método de exclusão — manutenções nunca são apagadas. */
export class ManutencaoRepository {
  constructor(private db: Database) {}

  async criar(m: DadosManutencao & { id_tecnico: number }, db = this.db): Promise<number> {
    const r = await db.execute(
      `INSERT INTO MANUTENCAO (id_dispositivo, id_tecnico, id_chamado, data_manutencao, descricao, custo, data_conclusao)
       VALUES (?, ?, ?, ?, ?, ?, NULL)`,
      [m.id_dispositivo, m.id_tecnico, m.id_chamado, m.data_manutencao, m.descricao, m.custo],
    );
    return r.insertId;
  }

  buscar(id: number, db = this.db): Promise<ManutencaoDetalhe | undefined> {
    return db.queryOne<ManutencaoDetalhe>(`${SELECT} WHERE m.id_manutencao = ?`, [id]);
  }

  /** RF20: histórico de manutenções do dispositivo. */
  listarPorDispositivo(idDispositivo: number): Promise<ManutencaoDetalhe[]> {
    return this.db.query<ManutencaoDetalhe>(`${SELECT} WHERE m.id_dispositivo = ? ORDER BY m.data_manutencao DESC, m.id_manutencao DESC`, [idDispositivo]);
  }

  listarPorChamado(idChamado: number): Promise<ManutencaoDetalhe[]> {
    return this.db.query<ManutencaoDetalhe>(`${SELECT} WHERE m.id_chamado = ? ORDER BY m.data_manutencao DESC`, [idChamado]);
  }

  listarAbertas(): Promise<ManutencaoDetalhe[]> {
    return this.db.query<ManutencaoDetalhe>(`${SELECT} WHERE m.data_conclusao IS NULL ORDER BY m.data_manutencao`);
  }

  async contarAbertas(idDispositivo: number, db = this.db): Promise<number> {
    const r = await db.queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM MANUTENCAO WHERE id_dispositivo = ? AND data_conclusao IS NULL", [
      idDispositivo,
    ]);
    return Number(r?.total ?? 0);
  }

  async concluir(id: number, quando: string, db = this.db): Promise<boolean> {
    const r = await db.execute("UPDATE MANUTENCAO SET data_conclusao = ? WHERE id_manutencao = ? AND data_conclusao IS NULL", [quando, id]);
    return r.affectedRows === 1;
  }
}

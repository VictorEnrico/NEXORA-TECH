import { Database, Param } from "../database/Database";
import { DadosDispositivo, Dispositivo, StatusDispositivo } from "../models/Dispositivo";

export interface DispositivoDetalhe extends Dispositivo {
  tipo: string;
  departamento: string;
  vlan: string;
  ips: string | null;
}

export interface FiltroDispositivos {
  id_tipo?: number;
  andar?: number;
  id_departamento?: number;
  id_vlan?: number;
  status?: StatusDispositivo;
  busca?: string;
}

const SELECT = `SELECT d.*, t.nome AS tipo, dp.nome AS departamento, v.nome AS vlan,
  (SELECT MIN(ip.endereco) FROM ENDERECO_IP ip WHERE ip.id_dispositivo = d.id_dispositivo) AS ips
  FROM DISPOSITIVO_REDE d
  JOIN TIPO_DISPOSITIVO t ON t.id_tipo = d.id_tipo
  JOIN DEPARTAMENTO dp ON dp.id_departamento = d.id_departamento
  JOIN VLAN v ON v.id_vlan = d.id_vlan`;

export class DispositivoRepository {
  constructor(private db: Database) {}

  private montarWhere(f: FiltroDispositivos): { sql: string; params: Param[] } {
    const where: string[] = [];
    const params: Param[] = [];
    const igual = (coluna: string, valor: Param | undefined) => {
      if (valor !== undefined && valor !== null && valor !== "") {
        where.push(`${coluna} = ?`);
        params.push(valor);
      }
    };
    igual("d.id_tipo", f.id_tipo);
    igual("d.andar", f.andar);
    igual("d.id_departamento", f.id_departamento);
    igual("d.id_vlan", f.id_vlan);
    igual("d.status", f.status);
    if (f.busca) {
      where.push("(d.nome LIKE ? OR d.mac LIKE ? OR d.modelo LIKE ?)");
      const b = `%${f.busca}%`;
      params.push(b, b, b);
    }
    return { sql: where.length ? "WHERE " + where.join(" AND ") : "", params };
  }

  /** RF07 / RNF01: filtros indexados e paginados. */
  async filtrar(f: FiltroDispositivos, pagina = 1, porPagina = 50): Promise<{ itens: DispositivoDetalhe[]; total: number }> {
    const { sql, params } = this.montarWhere(f);
    const total = await this.db.queryOne<{ total: number }>(`SELECT COUNT(*) AS total FROM DISPOSITIVO_REDE d ${sql}`, params);
    const itens = await this.db.query<DispositivoDetalhe>(`${SELECT} ${sql} ORDER BY d.nome LIMIT ? OFFSET ?`, [
      ...params,
      porPagina,
      (pagina - 1) * porPagina,
    ]);
    return { itens, total: Number(total?.total ?? 0) };
  }

  buscar(id: number, db = this.db): Promise<DispositivoDetalhe | undefined> {
    return db.queryOne<DispositivoDetalhe>(`${SELECT} WHERE d.id_dispositivo = ?`, [id]);
  }

  /** Lista enxuta para campos de seleção. */
  listarOpcoes(filtro: { id_departamento?: number; somenteSemServidor?: boolean } = {}): Promise<{ id_dispositivo: number; nome: string; sala: string | null; tipo: string }[]> {
    const where: string[] = ["d.status <> 'INATIVO'"];
    const params: Param[] = [];
    if (filtro.id_departamento) {
      where.push("d.id_departamento = ?");
      params.push(filtro.id_departamento);
    }
    if (filtro.somenteSemServidor) where.push("NOT EXISTS (SELECT 1 FROM SERVIDOR s WHERE s.id_dispositivo = d.id_dispositivo)");
    return this.db.query(
      `SELECT d.id_dispositivo, d.nome, d.sala, t.nome AS tipo FROM DISPOSITIVO_REDE d JOIN TIPO_DISPOSITIVO t ON t.id_tipo = d.id_tipo
       WHERE ${where.join(" AND ")} ORDER BY d.nome`,
      params,
    );
  }

  existeNoDepartamento(idDispositivo: number, idDepartamento: number): Promise<{ id_dispositivo: number } | undefined> {
    return this.db.queryOne("SELECT id_dispositivo FROM DISPOSITIVO_REDE WHERE id_dispositivo = ? AND id_departamento = ?", [
      idDispositivo,
      idDepartamento,
    ]);
  }

  async criar(d: DadosDispositivo): Promise<number> {
    const r = await this.db.execute(
      `INSERT INTO DISPOSITIVO_REDE (nome, id_tipo, modelo, mac, andar, sala, id_departamento, id_vlan, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ATIVO')`,
      [d.nome, d.id_tipo, d.modelo, d.mac, d.andar, d.sala, d.id_departamento, d.id_vlan],
    );
    return r.insertId;
  }

  async atualizar(id: number, d: DadosDispositivo): Promise<void> {
    await this.db.execute(
      `UPDATE DISPOSITIVO_REDE SET nome = ?, id_tipo = ?, modelo = ?, mac = ?, andar = ?, sala = ?, id_departamento = ?, id_vlan = ?
       WHERE id_dispositivo = ?`,
      [d.nome, d.id_tipo, d.modelo, d.mac, d.andar, d.sala, d.id_departamento, d.id_vlan, id],
    );
  }

  async atualizarStatus(id: number, status: StatusDispositivo, db = this.db): Promise<void> {
    await db.execute("UPDATE DISPOSITIVO_REDE SET status = ? WHERE id_dispositivo = ?", [status, id]);
  }

  listarTipos(): Promise<{ id_tipo: number; nome: string }[]> {
    return this.db.query("SELECT id_tipo, nome FROM TIPO_DISPOSITIVO ORDER BY nome");
  }
}

import { Database } from "../database/Database";
import { Vlan } from "../models/Vlan";

export interface VlanResumo extends Vlan {
  ips_em_uso: number;
  dispositivos: number;
}

export interface EnderecoIpDetalhe {
  id_ip: number;
  id_vlan: number;
  endereco: string;
  id_dispositivo: number | null;
  dispositivo: string | null;
}

export class VlanRepository {
  constructor(private db: Database) {}

  listar(): Promise<VlanResumo[]> {
    return this.db.query<VlanResumo>(
      `SELECT v.*,
        (SELECT COUNT(*) FROM ENDERECO_IP ip WHERE ip.id_vlan = v.id_vlan AND ip.id_dispositivo IS NOT NULL) AS ips_em_uso,
        (SELECT COUNT(*) FROM DISPOSITIVO_REDE d WHERE d.id_vlan = v.id_vlan) AS dispositivos
       FROM VLAN v ORDER BY v.id_vlan`,
    );
  }

  buscar(id: number, db = this.db): Promise<Vlan | undefined> {
    return db.queryOne<Vlan>("SELECT * FROM VLAN WHERE id_vlan = ?", [id]);
  }

  async criar(v: Vlan): Promise<void> {
    await this.db.execute("INSERT INTO VLAN (id_vlan, nome, sub_rede, mascara, gateway, finalidade) VALUES (?, ?, ?, ?, ?, ?)", [
      v.id_vlan,
      v.nome,
      v.sub_rede,
      v.mascara,
      v.gateway,
      v.finalidade,
    ]);
  }

  async atualizar(id: number, v: Omit<Vlan, "id_vlan">): Promise<void> {
    await this.db.execute("UPDATE VLAN SET nome = ?, sub_rede = ?, mascara = ?, gateway = ?, finalidade = ? WHERE id_vlan = ?", [
      v.nome,
      v.sub_rede,
      v.mascara,
      v.gateway,
      v.finalidade,
      id,
    ]);
  }

  /** Endereços IP da VLAN que estão atribuídos a dispositivos. */
  listarIps(idVlan: number): Promise<EnderecoIpDetalhe[]> {
    return this.db.query<EnderecoIpDetalhe>(
      `SELECT ip.id_ip, ip.id_vlan, ip.endereco, ip.id_dispositivo, d.nome AS dispositivo
       FROM ENDERECO_IP ip LEFT JOIN DISPOSITIVO_REDE d ON d.id_dispositivo = ip.id_dispositivo
       WHERE ip.id_vlan = ? AND ip.id_dispositivo IS NOT NULL`,
      [idVlan],
    );
  }

  listarIpsDoDispositivo(idDispositivo: number): Promise<EnderecoIpDetalhe[]> {
    return this.db.query<EnderecoIpDetalhe>(
      "SELECT id_ip, id_vlan, endereco, id_dispositivo, NULL AS dispositivo FROM ENDERECO_IP WHERE id_dispositivo = ? ORDER BY endereco",
      [idDispositivo],
    );
  }

  buscarIp(endereco: string, db = this.db): Promise<EnderecoIpDetalhe | undefined> {
    return db.queryOne<EnderecoIpDetalhe>("SELECT id_ip, id_vlan, endereco, id_dispositivo, NULL AS dispositivo FROM ENDERECO_IP WHERE endereco = ?", [
      endereco,
    ]);
  }

  buscarIpPorId(id: number): Promise<EnderecoIpDetalhe | undefined> {
    return this.db.queryOne<EnderecoIpDetalhe>("SELECT id_ip, id_vlan, endereco, id_dispositivo, NULL AS dispositivo FROM ENDERECO_IP WHERE id_ip = ?", [id]);
  }

  async inserirIp(idVlan: number, endereco: string, idDispositivo: number, db = this.db): Promise<number> {
    return (await db.execute("INSERT INTO ENDERECO_IP (id_vlan, endereco, id_dispositivo) VALUES (?, ?, ?)", [idVlan, endereco, idDispositivo])).insertId;
  }

  /** Reaproveita um IP livre; só altera se ele continuar livre (evita corrida). */
  async ocuparIp(idIp: number, idVlan: number, idDispositivo: number, db = this.db): Promise<boolean> {
    const r = await db.execute("UPDATE ENDERECO_IP SET id_dispositivo = ?, id_vlan = ? WHERE id_ip = ? AND id_dispositivo IS NULL", [
      idDispositivo,
      idVlan,
      idIp,
    ]);
    return r.affectedRows === 1;
  }

  async liberarIp(idIp: number): Promise<void> {
    await this.db.execute("UPDATE ENDERECO_IP SET id_dispositivo = NULL WHERE id_ip = ?", [idIp]);
  }
}

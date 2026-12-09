import { Database } from "../database/Database";
import { DadosServidor, Servidor } from "../models/Servidor";

export interface ServidorDetalhe extends Servidor {
  dispositivo: string;
  andar: number;
  sala: string | null;
  status: string;
  ip: string | null;
}

const SELECT = `SELECT s.*, d.nome AS dispositivo, d.andar, d.sala, d.status,
  (SELECT MIN(ip.endereco) FROM ENDERECO_IP ip WHERE ip.id_dispositivo = d.id_dispositivo) AS ip
  FROM SERVIDOR s JOIN DISPOSITIVO_REDE d ON d.id_dispositivo = s.id_dispositivo`;

export class ServidorRepository {
  constructor(private db: Database) {}

  listar(): Promise<ServidorDetalhe[]> {
    return this.db.query<ServidorDetalhe>(`${SELECT} ORDER BY d.nome`);
  }

  buscar(id: number): Promise<ServidorDetalhe | undefined> {
    return this.db.queryOne<ServidorDetalhe>(`${SELECT} WHERE s.id_servidor = ?`, [id]);
  }

  buscarPorDispositivo(idDispositivo: number): Promise<ServidorDetalhe | undefined> {
    return this.db.queryOne<ServidorDetalhe>(`${SELECT} WHERE s.id_dispositivo = ?`, [idDispositivo]);
  }

  async criar(s: DadosServidor): Promise<number> {
    const r = await this.db.execute("INSERT INTO SERVIDOR (id_dispositivo, sistema_operacional, servico, ambiente) VALUES (?, ?, ?, ?)", [
      s.id_dispositivo,
      s.sistema_operacional,
      s.servico,
      s.ambiente,
    ]);
    return r.insertId;
  }

  async atualizar(id: number, s: DadosServidor): Promise<void> {
    await this.db.execute("UPDATE SERVIDOR SET id_dispositivo = ?, sistema_operacional = ?, servico = ?, ambiente = ? WHERE id_servidor = ?", [
      s.id_dispositivo,
      s.sistema_operacional,
      s.servico,
      s.ambiente,
      id,
    ]);
  }
}

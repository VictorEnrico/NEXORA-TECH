import { Database } from "../database/Database";
import { DadosDepartamento, Departamento } from "../models/Departamento";

export class DepartamentoRepository {
  constructor(private db: Database) {}

  listar(): Promise<Departamento[]> {
    return this.db.query<Departamento>("SELECT id_departamento, nome, andar FROM DEPARTAMENTO ORDER BY andar, nome");
  }

  buscar(id: number, db = this.db): Promise<Departamento | undefined> {
    return db.queryOne<Departamento>("SELECT id_departamento, nome, andar FROM DEPARTAMENTO WHERE id_departamento = ?", [id]);
  }

  buscarPorNome(nome: string): Promise<Departamento | undefined> {
    return this.db.queryOne<Departamento>("SELECT id_departamento, nome, andar FROM DEPARTAMENTO WHERE LOWER(nome) = LOWER(?)", [nome]);
  }

  async criar(d: DadosDepartamento): Promise<number> {
    return (await this.db.execute("INSERT INTO DEPARTAMENTO (nome, andar) VALUES (?, ?)", [d.nome, d.andar])).insertId;
  }

  async atualizar(id: number, d: DadosDepartamento): Promise<void> {
    await this.db.execute("UPDATE DEPARTAMENTO SET nome = ?, andar = ? WHERE id_departamento = ?", [d.nome, d.andar, id]);
  }
}

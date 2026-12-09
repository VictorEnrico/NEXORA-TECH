import { ValidationError } from "../models/errors";
import { validarServicoTI } from "../models/ServicoTI";
import { DepartamentoRepository } from "../repositories/DepartamentoRepository";
import { ServicoTIRepository } from "../repositories/ServicoTIRepository";
import { comConflito, existe } from "./util";

/** RF21: catálogo de serviços de TI. */
export class ServicoTIService {
  constructor(private servicos: ServicoTIRepository, private departamentos: DepartamentoRepository) {}

  listar(somenteAtivos = false) {
    return this.servicos.listar(somenteAtivos);
  }

  async buscar(id: number) {
    return existe(await this.servicos.buscar(id), "Serviço de TI");
  }

  private async garantirDepartamento(id: number) {
    if (!(await this.departamentos.buscar(id))) throw new ValidationError("Departamento inválido", { id_departamento: "Departamento não encontrado" });
  }

  async criar(entrada: Record<string, unknown>) {
    const s = validarServicoTI(entrada);
    await this.garantirDepartamento(s.id_departamento);
    const id = await comConflito(() => this.servicos.criar(s), "Já existe um serviço com esse nome", "nome");
    return { id_servico: id, ...s };
  }

  async atualizar(id: number, entrada: Record<string, unknown>) {
    await this.buscar(id);
    const s = validarServicoTI(entrada);
    await this.garantirDepartamento(s.id_departamento);
    const ativo = entrada.ativo === "1" || entrada.ativo === true || entrada.ativo === "on";
    await comConflito(() => this.servicos.atualizar(id, { ...s, ativo }), "Já existe um serviço com esse nome", "nome");
  }
}

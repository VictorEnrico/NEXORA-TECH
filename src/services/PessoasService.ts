import { Database } from "../database/Database";
import { EventBus } from "../events/EventBus";
import { validarDepartamento } from "../models/Departamento";
import { ConflictError, ValidationError } from "../models/errors";
import { validarFuncionario } from "../models/Funcionario";
import { DepartamentoRepository } from "../repositories/DepartamentoRepository";
import { FuncionarioRepository } from "../repositories/FuncionarioRepository";
import { comConflito, existe } from "./util";

/** Contexto Organização: departamentos (RF04) e funcionários (RF05). */
export class PessoasService {
  constructor(
    private db: Database,
    private departamentos: DepartamentoRepository,
    private funcionarios: FuncionarioRepository,
    private eventos: EventBus,
  ) {}

  listarDepartamentos() {
    return this.departamentos.listar();
  }

  async buscarDepartamento(id: number) {
    return existe(await this.departamentos.buscar(id), "Departamento");
  }

  async criarDepartamento(entrada: Record<string, unknown>) {
    const d = validarDepartamento(entrada);
    const id = await comConflito(() => this.departamentos.criar(d), "Já existe um departamento com esse nome", "nome");
    return { id_departamento: id, ...d };
  }

  async atualizarDepartamento(id: number, entrada: Record<string, unknown>) {
    await this.buscarDepartamento(id);
    const d = validarDepartamento(entrada);
    await comConflito(() => this.departamentos.atualizar(id, d), "Já existe um departamento com esse nome", "nome");
    return { id_departamento: id, ...d };
  }

  listarFuncionarios(filtro: { busca?: string; id_departamento?: number }) {
    return this.funcionarios.listar(filtro);
  }

  async buscarFuncionario(id: number) {
    return existe(await this.funcionarios.buscar(id), "Funcionário");
  }

  private async garantirUnico(cpf: string, email: string, ignorarId?: number) {
    const existentes = (await this.funcionarios.buscarPorCpfOuEmail(cpf, email)).filter((f) => f.id_funcionario !== ignorarId);
    const campos: Record<string, string> = {};
    if (existentes.some((f) => f.cpf === cpf)) campos.cpf = "CPF já cadastrado";
    if (existentes.some((f) => f.email === email)) campos.email = "E-mail já cadastrado";
    if (Object.keys(campos).length) throw new ConflictError("CPF ou e-mail já cadastrado", campos);
  }

  private async garantirDepartamento(id: number) {
    if (!(await this.departamentos.buscar(id))) throw new ValidationError("Departamento inválido", { id_departamento: "Departamento não encontrado" });
  }

  async criarFuncionario(entrada: Record<string, unknown>) {
    const f = validarFuncionario(entrada);
    await this.garantirDepartamento(f.id_departamento);
    await this.garantirUnico(f.cpf, f.email);
    const id = await comConflito(() => this.funcionarios.criar(f), "CPF ou e-mail já cadastrado");
    return { id_funcionario: id, ...f };
  }

  async atualizarFuncionario(id: number, entrada: Record<string, unknown>) {
    await this.buscarFuncionario(id);
    const f = validarFuncionario(entrada);
    await this.garantirDepartamento(f.id_departamento);
    await this.garantirUnico(f.cpf, f.email, id);
    await comConflito(() => this.funcionarios.atualizar(id, f), "CPF ou e-mail já cadastrado");
    return { id_funcionario: id, ...f };
  }

  /** Desliga o funcionário e publica FuncionarioDesligado (o Acesso desativa o usuário). */
  async desligarFuncionario(id: number) {
    await this.buscarFuncionario(id);
    await this.db.transaction(async (tx) => {
      await this.funcionarios.definirAtivo(id, false, tx);
      await this.eventos.publish("FuncionarioDesligado", { id_funcionario: id }, tx);
    });
  }

  async reativarFuncionario(id: number) {
    await this.buscarFuncionario(id);
    await this.funcionarios.definirAtivo(id, true);
  }
}

import { Database } from "../database/Database";
import { EventBus } from "../events/EventBus";
import { Chamado, PRIORIDADES, Prioridade, STATUS_CHAMADO, StatusChamado, validarNovoChamado } from "../models/Chamado";
import { BusinessRuleError, ConflictError, ForbiddenError, ValidationError } from "../models/errors";
import { pode } from "../models/Perfil";
import { UsuarioLogado } from "../models/Usuario";
import { ChamadoDetalhe, ChamadoRepository, FiltroFila } from "../repositories/ChamadoRepository";
import { DispositivoRepository } from "../repositories/DispositivoRepository";
import { FuncionarioRepository } from "../repositories/FuncionarioRepository";
import { ServicoTIRepository } from "../repositories/ServicoTIRepository";
import { agora } from "../utils/datas";
import { comConflito, existe } from "./util";

/** Contexto Atendimento (núcleo): RF13 a RF18. */
export class ChamadoService {
  constructor(
    private db: Database,
    private chamados: ChamadoRepository,
    private dispositivos: DispositivoRepository,
    private funcionarios: FuncionarioRepository,
    private servicos: ServicoTIRepository,
    private eventos: EventBus,
    private relogio: () => Date = () => new Date(),
  ) {}

  /** RF13 + RF16: abre com status "aberto" e data de abertura. */
  async abrir(usuario: UsuarioLogado, entrada: Record<string, unknown>): Promise<ChamadoDetalhe> {
    const novo = validarNovoChamado(entrada);
    if (novo.id_dispositivo !== null) {
      // quem não é da TI só aponta dispositivos do próprio departamento (não enxerga o inventário — RNF05)
      const ok = pode(usuario.perfil, "inventario:ver")
        ? await this.dispositivos.buscar(novo.id_dispositivo)
        : await this.dispositivos.existeNoDepartamento(novo.id_dispositivo, usuario.id_departamento);
      if (!ok) throw new ValidationError("Dispositivo inválido", { id_dispositivo: "Dispositivo não encontrado" });
    }
    const chamado = Chamado.abrir(novo, usuario.id_funcionario, agora(this.relogio()));
    const id = await this.db.transaction(async (tx) => {
      const id = await this.chamados.criar(chamado.snapshot, tx);
      await this.eventos.publish("ChamadoAberto", { id_chamado: id, id_solicitante: usuario.id_funcionario }, tx);
      return id;
    });
    return (await this.chamados.buscar(id))!;
  }

  /** RF17 + RNF05: o solicitante vê os próprios; a TI vê todos; os demais recebem 403. */
  async ver(usuario: UsuarioLogado, id: number): Promise<ChamadoDetalhe> {
    const c = existe(await this.chamados.buscar(id), "Chamado");
    if (c.id_solicitante !== usuario.id_funcionario && !pode(usuario.perfil, "chamado:atender")) {
      throw new ForbiddenError("Você só pode ver os seus próprios chamados");
    }
    return c;
  }

  meusChamados(usuario: UsuarioLogado) {
    return this.chamados.listarPorSolicitante(usuario.id_funcionario);
  }

  static lerFiltroFila(q: Record<string, unknown>, usuario: UsuarioLogado): FiltroFila {
    return {
      status: STATUS_CHAMADO.includes(q.status as StatusChamado) ? (q.status as StatusChamado) : undefined,
      prioridade: PRIORIDADES.includes(q.prioridade as Prioridade) ? (q.prioridade as Prioridade) : undefined,
      id_tecnico: q.meus === "1" ? usuario.id_funcionario : undefined,
      semTecnico: q.sem_tecnico === "1",
    };
  }

  fila(filtro: FiltroFila) {
    return this.chamados.listarFila(filtro);
  }

  servicosDoChamado(id: number) {
    return this.chamados.listarServicos(id);
  }

  contarPorStatus(idSolicitante?: number) {
    return this.chamados.contarPorStatus(idSolicitante);
  }

  private async alterar(id: number, fn: (c: Chamado) => void): Promise<ChamadoDetalhe> {
    return this.db.transaction(async (tx) => {
      const atual = existe(await this.chamados.buscar(id, tx), "Chamado");
      const chamado = Chamado.reconstituir(atual);
      const statusAntes = atual.status;
      fn(chamado);
      const depois = chamado.snapshot;
      await this.chamados.salvar({ ...depois, id_chamado: id }, tx);
      if (depois.status === "RESOLVIDO" && statusAntes !== "RESOLVIDO") {
        await this.eventos.publish("ChamadoResolvido", { id_chamado: id }, tx);
      }
      return (await this.chamados.buscar(id, tx))!;
    });
  }

  /** RF14: o técnico assume (ou atribui a outro técnico) e define a prioridade. */
  async assumir(usuario: UsuarioLogado, id: number, entrada: Record<string, unknown> = {}) {
    let idTecnico = usuario.id_funcionario;
    if (entrada.id_tecnico !== undefined && entrada.id_tecnico !== "") {
      idTecnico = Number(entrada.id_tecnico);
      const tecnicos = await this.funcionarios.listarTecnicos();
      if (!tecnicos.some((t) => t.id_funcionario === idTecnico)) throw new ValidationError("Técnico inválido", { id_tecnico: "Escolha um técnico" });
    }
    return this.alterar(id, (c) => {
      c.assumir(idTecnico);
      if (entrada.prioridade) c.definirPrioridade(entrada.prioridade);
    });
  }

  async definirPrioridade(id: number, prioridade: unknown) {
    return this.alterar(id, (c) => c.definirPrioridade(prioridade));
  }

  /** RF15 + RF16 */
  async mudarStatus(id: number, status: unknown) {
    return this.alterar(id, (c) => c.mudarStatus(status, agora(this.relogio())));
  }

  /** RF18: vincula um ou mais serviços de TI. */
  async vincularServicos(id: number, idsEntrada: unknown) {
    const ids = (Array.isArray(idsEntrada) ? idsEntrada : [idsEntrada]).filter((v) => v !== undefined && v !== "").map(Number);
    if (!ids.length || ids.some((n) => !Number.isInteger(n))) throw new ValidationError("Escolha ao menos um serviço", { id_servico: "Escolha ao menos um serviço" });
    const c = existe(await this.chamados.buscar(id), "Chamado");
    Chamado.reconstituir(c).garantirPodeVincularServico();
    const jaVinculados = new Set((await this.chamados.listarServicos(id)).map((s) => s.id_servico));
    for (const idServico of ids) {
      const s = await this.servicos.buscar(idServico);
      if (!s || !s.ativo) throw new ValidationError("Serviço inválido", { id_servico: "Serviço não encontrado ou inativo" });
      if (jaVinculados.has(idServico)) throw new ConflictError(`O serviço ${s.nome} já está vinculado`);
      await comConflito(() => this.chamados.vincularServico(id, idServico), "Serviço já vinculado");
    }
  }

  async desvincularServico(id: number, idServico: number) {
    const c = existe(await this.chamados.buscar(id), "Chamado");
    if (c.status === "FECHADO") throw new BusinessRuleError("Chamado fechado não pode ser alterado");
    await this.chamados.desvincularServico(id, idServico);
  }

  tecnicos() {
    return this.funcionarios.listarTecnicos();
  }

  /** Dispositivos que o usuário pode indicar ao abrir um chamado. */
  dispositivosParaChamado(usuario: UsuarioLogado) {
    return this.dispositivos.listarOpcoes(pode(usuario.perfil, "inventario:ver") ? {} : { id_departamento: usuario.id_departamento });
  }
}

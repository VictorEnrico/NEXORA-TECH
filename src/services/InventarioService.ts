import { Database } from "../database/Database";
import { DadosDispositivo, STATUS_DISPOSITIVO, StatusDispositivo, validarDispositivo, validarMudancaStatus } from "../models/Dispositivo";
import { BusinessRuleError, ValidationError } from "../models/errors";
import { validarServidor } from "../models/Servidor";
import { DepartamentoRepository } from "../repositories/DepartamentoRepository";
import { DispositivoRepository, FiltroDispositivos } from "../repositories/DispositivoRepository";
import { ManutencaoRepository } from "../repositories/ManutencaoRepository";
import { ServidorRepository } from "../repositories/ServidorRepository";
import { VlanRepository } from "../repositories/VlanRepository";
import { comConflito, existe } from "./util";

const int = (v: unknown) => (v === undefined || v === "" || v === null || !Number.isInteger(Number(v)) ? undefined : Number(v));

/** Contexto Inventário: dispositivos (RF06–RF08) e servidores (RF09). */
export class InventarioService {
  constructor(
    private db: Database,
    private dispositivos: DispositivoRepository,
    private servidores: ServidorRepository,
    private departamentos: DepartamentoRepository,
    private vlans: VlanRepository,
    private manutencoes: ManutencaoRepository,
  ) {}

  static lerFiltro(q: Record<string, unknown>): FiltroDispositivos {
    return {
      id_tipo: int(q.id_tipo),
      andar: int(q.andar),
      id_departamento: int(q.id_departamento),
      id_vlan: int(q.id_vlan),
      status: STATUS_DISPOSITIVO.includes(q.status as StatusDispositivo) ? (q.status as StatusDispositivo) : undefined,
      busca: typeof q.busca === "string" && q.busca.trim() ? q.busca.trim().slice(0, 60) : undefined,
    };
  }

  filtrar(filtro: FiltroDispositivos, pagina = 1) {
    return this.dispositivos.filtrar(filtro, Math.max(1, pagina));
  }

  async buscar(id: number) {
    return existe(await this.dispositivos.buscar(id), "Dispositivo");
  }

  listarTipos() {
    return this.dispositivos.listarTipos();
  }

  private async garantirReferencias(d: DadosDispositivo) {
    const campos: Record<string, string> = {};
    if (!(await this.departamentos.buscar(d.id_departamento))) campos.id_departamento = "Departamento não encontrado";
    if (!(await this.vlans.buscar(d.id_vlan))) campos.id_vlan = "VLAN não encontrada";
    if (!(await this.dispositivos.listarTipos()).some((t) => t.id_tipo === d.id_tipo)) campos.id_tipo = "Tipo não encontrado";
    if (Object.keys(campos).length) throw new ValidationError("Confira os campos destacados", campos);
  }

  async criar(entrada: Record<string, unknown>) {
    const d = validarDispositivo(entrada);
    await this.garantirReferencias(d);
    const id = await comConflito(() => this.dispositivos.criar(d), "Nome ou MAC já cadastrado em outro dispositivo", "mac");
    return { id_dispositivo: id, ...d, status: "ATIVO" as const };
  }

  async atualizar(id: number, entrada: Record<string, unknown>) {
    await this.buscar(id);
    const d = validarDispositivo(entrada);
    await this.garantirReferencias(d);
    await comConflito(() => this.dispositivos.atualizar(id, d), "Nome ou MAC já cadastrado em outro dispositivo", "mac");
  }

  /** RF08: técnico altera o status, respeitando a manutenção em aberto. */
  async alterarStatus(id: number, status: unknown) {
    await this.buscar(id);
    await this.db.transaction(async (tx) => {
      let novo: StatusDispositivo;
      try {
        novo = validarMudancaStatus(status, (await this.manutencoes.contarAbertas(id, tx)) > 0);
      } catch (e) {
        throw new BusinessRuleError((e as Error).message, { status: (e as Error).message });
      }
      await this.dispositivos.atualizarStatus(id, novo, tx);
    });
  }

  // ---- Servidores (RF09)
  listarServidores() {
    return this.servidores.listar();
  }

  async buscarServidor(id: number) {
    return existe(await this.servidores.buscar(id), "Servidor");
  }

  dispositivosParaServidor() {
    return this.dispositivos.listarOpcoes({ somenteSemServidor: true });
  }

  async criarServidor(entrada: Record<string, unknown>) {
    const s = validarServidor(entrada);
    if (!(await this.dispositivos.buscar(s.id_dispositivo))) throw new ValidationError("Dispositivo inválido", { id_dispositivo: "Dispositivo não encontrado" });
    const id = await comConflito(() => this.servidores.criar(s), "Esse dispositivo já está ligado a um servidor", "id_dispositivo");
    return { id_servidor: id, ...s };
  }

  async atualizarServidor(id: number, entrada: Record<string, unknown>) {
    await this.buscarServidor(id);
    const s = validarServidor(entrada);
    if (!(await this.dispositivos.buscar(s.id_dispositivo))) throw new ValidationError("Dispositivo inválido", { id_dispositivo: "Dispositivo não encontrado" });
    await comConflito(() => this.servidores.atualizar(id, s), "Esse dispositivo já está ligado a um servidor", "id_dispositivo");
  }
}

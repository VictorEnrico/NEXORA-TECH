import { Database } from "../database/Database";
import { EventBus } from "../events/EventBus";
import { BusinessRuleError, ValidationError } from "../models/errors";
import { validarManutencao } from "../models/Manutencao";
import { UsuarioLogado } from "../models/Usuario";
import { ChamadoRepository } from "../repositories/ChamadoRepository";
import { DispositivoRepository } from "../repositories/DispositivoRepository";
import { ManutencaoRepository } from "../repositories/ManutencaoRepository";
import { agora } from "../utils/datas";
import { existe } from "./util";

/** Contexto Manutenção: RF19 e RF20. */
export class ManutencaoService {
  constructor(
    private db: Database,
    private manutencoes: ManutencaoRepository,
    private dispositivos: DispositivoRepository,
    private chamados: ChamadoRepository,
    private eventos: EventBus,
    private relogio: () => Date = () => new Date(),
  ) {}

  /** RF19: registra e publica ManutencaoRegistrada (o Inventário põe o dispositivo "em manutenção"). */
  async registrar(usuario: UsuarioLogado, entrada: Record<string, unknown>) {
    const m = validarManutencao(entrada);
    const disp = await this.dispositivos.buscar(m.id_dispositivo);
    if (!disp) throw new ValidationError("Dispositivo inválido", { id_dispositivo: "Dispositivo não encontrado" });
    if (disp.status === "INATIVO") throw new BusinessRuleError("Dispositivo inativo não recebe manutenção; reative-o antes");
    if (m.id_chamado !== null) {
      const c = await this.chamados.buscar(m.id_chamado);
      if (!c) throw new ValidationError("Chamado inválido", { id_chamado: "Chamado não encontrado" });
      if (c.status === "FECHADO") throw new BusinessRuleError("Chamado fechado não recebe novas manutenções");
    }
    const id = await this.db.transaction(async (tx) => {
      const id = await this.manutencoes.criar({ ...m, id_tecnico: usuario.id_funcionario }, tx);
      await this.eventos.publish("ManutencaoRegistrada", { id_manutencao: id, id_dispositivo: m.id_dispositivo }, tx);
      return id;
    });
    return (await this.manutencoes.buscar(id))!;
  }

  /** Conclui e publica ManutencaoConcluida (o dispositivo volta a "ativo" se não houver outra aberta). */
  async concluir(id: number) {
    const m = existe(await this.manutencoes.buscar(id), "Manutenção");
    await this.db.transaction(async (tx) => {
      if (!(await this.manutencoes.concluir(id, agora(this.relogio()), tx))) throw new BusinessRuleError("Essa manutenção já foi concluída");
      await this.eventos.publish("ManutencaoConcluida", { id_manutencao: id, id_dispositivo: m.id_dispositivo }, tx);
    });
    return m;
  }

  /** RF20 */
  historico(idDispositivo: number) {
    return this.manutencoes.listarPorDispositivo(idDispositivo);
  }

  doChamado(idChamado: number) {
    return this.manutencoes.listarPorChamado(idChamado);
  }

  abertas() {
    return this.manutencoes.listarAbertas();
  }
}

import { Database } from "../database/Database";

/**
 * Eventos de domínio (seção 3.4). Os handlers rodam na mesma transação de quem publica,
 * então o efeito colateral (ex.: status do dispositivo) nunca fica pela metade.
 */
export interface EventosDominio {
  ChamadoAberto: { id_chamado: number; id_solicitante: number };
  ChamadoResolvido: { id_chamado: number };
  ManutencaoRegistrada: { id_manutencao: number; id_dispositivo: number };
  ManutencaoConcluida: { id_manutencao: number; id_dispositivo: number };
  IPAtribuido: { endereco: string; id_dispositivo: number; id_vlan: number };
  FuncionarioDesligado: { id_funcionario: number };
}

type Handler<K extends keyof EventosDominio> = (payload: EventosDominio[K], tx: Database) => Promise<void>;

export class EventBus {
  private handlers = new Map<keyof EventosDominio, Handler<never>[]>();

  on<K extends keyof EventosDominio>(evento: K, handler: Handler<K>): void {
    const lista = this.handlers.get(evento) ?? [];
    lista.push(handler as Handler<never>);
    this.handlers.set(evento, lista);
  }

  async publish<K extends keyof EventosDominio>(evento: K, payload: EventosDominio[K], tx: Database): Promise<void> {
    for (const h of (this.handlers.get(evento) ?? []) as unknown as Handler<K>[]) await h(payload, tx);
  }
}

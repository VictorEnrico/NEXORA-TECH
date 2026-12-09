import { BusinessRuleError, Validador } from "./errors";

export const PRIORIDADES = ["BAIXA", "MEDIA", "ALTA", "CRITICA"] as const;
export type Prioridade = (typeof PRIORIDADES)[number];
export const ROTULO_PRIORIDADE: Record<Prioridade, string> = { BAIXA: "Baixa", MEDIA: "Média", ALTA: "Alta", CRITICA: "Crítica" };

export const STATUS_CHAMADO = ["ABERTO", "EM_ATENDIMENTO", "RESOLVIDO", "FECHADO"] as const;
export type StatusChamado = (typeof STATUS_CHAMADO)[number];
export const ROTULO_STATUS_CHAMADO: Record<StatusChamado, string> = {
  ABERTO: "Aberto",
  EM_ATENDIMENTO: "Em atendimento",
  RESOLVIDO: "Resolvido",
  FECHADO: "Fechado",
};

/** Transições permitidas (RF15). Fechar exige passar por "resolvido"; fechado é final. */
export const TRANSICOES: Record<StatusChamado, StatusChamado[]> = {
  ABERTO: ["EM_ATENDIMENTO"],
  EM_ATENDIMENTO: ["RESOLVIDO", "ABERTO"],
  RESOLVIDO: ["FECHADO", "EM_ATENDIMENTO"],
  FECHADO: [],
};

export interface DadosChamado {
  id_chamado?: number;
  assunto: string;
  descricao: string;
  id_solicitante: number;
  id_tecnico: number | null;
  id_dispositivo: number | null;
  prioridade: Prioridade | null;
  status: StatusChamado;
  data_abertura: string;
  data_resolucao: string | null;
  data_fechamento: string | null;
}

export interface NovoChamado {
  assunto: string;
  descricao: string;
  id_dispositivo: number | null;
}

/** RF13: assunto, descrição e, se houver, o dispositivo afetado. */
export function validarNovoChamado(entrada: Record<string, unknown>): NovoChamado {
  const v = new Validador();
  const assunto = v.texto("assunto", entrada.assunto, "Assunto", { min: 3, max: 120 });
  const descricao = v.texto("descricao", entrada.descricao, "Descrição", { min: 5, max: 5000 });
  const id_dispositivo = v.inteiro("id_dispositivo", entrada.id_dispositivo, "Dispositivo", { min: 1, opcional: true });
  v.verificar();
  return { assunto: assunto!, descricao: descricao!, id_dispositivo };
}

/** Agregado Chamado: concentra as regras de prioridade, responsável e ciclo de status. */
export class Chamado {
  private constructor(private dados: DadosChamado) {}

  static abrir(novo: NovoChamado, idSolicitante: number, agora: string): Chamado {
    return new Chamado({
      ...novo,
      id_solicitante: idSolicitante,
      id_tecnico: null,
      prioridade: null,
      status: "ABERTO",
      data_abertura: agora, // RF16
      data_resolucao: null,
      data_fechamento: null,
    });
  }

  static reconstituir(dados: DadosChamado): Chamado {
    return new Chamado({ ...dados });
  }

  get snapshot(): Readonly<DadosChamado> {
    return { ...this.dados };
  }

  private garantirEditavel(): void {
    if (this.dados.status === "FECHADO") {
      throw new BusinessRuleError("Chamado fechado não pode ser alterado; abra um novo chamado se o problema voltar");
    }
  }

  /** RF14: o técnico assume o chamado; um chamado aberto passa a "em atendimento". */
  assumir(idTecnico: number): void {
    this.garantirEditavel();
    this.dados.id_tecnico = idTecnico;
    if (this.dados.status === "ABERTO") this.dados.status = "EM_ATENDIMENTO";
  }

  /** RF14: baixa, média, alta ou crítica. */
  definirPrioridade(prioridade: unknown): void {
    this.garantirEditavel();
    if (!PRIORIDADES.includes(prioridade as Prioridade)) throw new BusinessRuleError("Prioridade inválida");
    this.dados.prioridade = prioridade as Prioridade;
  }

  /** RF15 e RF16: muda o status respeitando as transições e grava as datas. */
  mudarStatus(novo: unknown, agora: string): void {
    this.garantirEditavel();
    if (!STATUS_CHAMADO.includes(novo as StatusChamado)) throw new BusinessRuleError("Status inválido");
    const destino = novo as StatusChamado;
    const atual = this.dados.status;
    if (destino === atual) return;
    if (!TRANSICOES[atual].includes(destino)) {
      if (destino === "FECHADO") throw new BusinessRuleError('O chamado precisa passar por "resolvido" antes de ser fechado');
      throw new BusinessRuleError(`Não é possível mudar de "${ROTULO_STATUS_CHAMADO[atual]}" para "${ROTULO_STATUS_CHAMADO[destino]}"`);
    }
    if (destino === "EM_ATENDIMENTO" && !this.dados.id_tecnico) {
      throw new BusinessRuleError("Um técnico precisa assumir o chamado antes de colocá-lo em atendimento");
    }
    if (destino === "RESOLVIDO") this.dados.data_resolucao = agora;
    if (destino === "EM_ATENDIMENTO" && atual === "RESOLVIDO") this.dados.data_resolucao = null;
    if (destino === "ABERTO") this.dados.id_tecnico = null;
    if (destino === "FECHADO") this.dados.data_fechamento = agora;
    this.dados.status = destino;
  }

  /** RF18: vincular serviços só enquanto o chamado não estiver fechado. */
  garantirPodeVincularServico(): void {
    this.garantirEditavel();
  }
}

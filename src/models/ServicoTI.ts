import { Validador } from "./errors";

export const CRITICIDADES = ["BAIXA", "MEDIA", "ALTA"] as const;
export type Criticidade = (typeof CRITICIDADES)[number];
export const ROTULO_CRITICIDADE: Record<Criticidade, string> = { BAIXA: "Baixa", MEDIA: "Média", ALTA: "Alta" };

export interface ServicoTI {
  id_servico: number;
  nome: string;
  descricao: string | null;
  id_departamento: number;
  criticidade: Criticidade;
  ativo: number;
}

export type DadosServicoTI = Omit<ServicoTI, "id_servico" | "ativo">;

/** RF21: serviço com departamento responsável e criticidade. */
export function validarServicoTI(entrada: Record<string, unknown>): DadosServicoTI {
  const v = new Validador();
  const nome = v.texto("nome", entrada.nome, "Nome", { min: 2, max: 80 });
  const descricao = v.texto("descricao", entrada.descricao, "Descrição", { max: 255, opcional: true });
  const id_departamento = v.inteiro("id_departamento", entrada.id_departamento, "Departamento responsável", { min: 1 });
  const criticidade = v.opcao("criticidade", entrada.criticidade, "Criticidade", CRITICIDADES);
  v.verificar();
  return { nome: nome!, descricao, id_departamento: id_departamento!, criticidade: criticidade! };
}

import { BusinessRuleError, Validador } from "./errors";
import { dataValida } from "../utils/datas";

export interface Manutencao {
  id_manutencao: number;
  id_dispositivo: number;
  id_tecnico: number;
  id_chamado: number | null;
  data_manutencao: string;
  descricao: string;
  custo: number;
  data_conclusao: string | null;
}

export type DadosManutencao = Pick<Manutencao, "id_dispositivo" | "id_chamado" | "data_manutencao" | "descricao" | "custo">;

/** Objeto de valor Dinheiro: aceita "1.234,56", "1234.56" ou número; nunca negativo; 2 casas. */
export function paraDinheiro(entrada: unknown): number {
  let s = typeof entrada === "number" ? String(entrada) : String(entrada ?? "").trim().replace(/^R\$\s*/, "");
  if (!s) throw new Error("Custo é obrigatório");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) throw new Error("Custo inválido: use até duas casas decimais");
  const valor = Number(s);
  if (valor < 0) throw new BusinessRuleError("O custo de uma manutenção não pode ser negativo");
  if (valor > 99_999_999.99) throw new Error("Custo acima do limite");
  return Math.round(valor * 100) / 100;
}

/** RF19: dispositivo, data, descrição e custo (nunca negativo). */
export function validarManutencao(entrada: Record<string, unknown>): DadosManutencao {
  const v = new Validador();
  const id_dispositivo = v.inteiro("id_dispositivo", entrada.id_dispositivo, "Dispositivo", { min: 1 });
  const id_chamado = v.inteiro("id_chamado", entrada.id_chamado, "Chamado", { min: 1, opcional: true });
  const data = String(entrada.data_manutencao ?? "").trim();
  if (!dataValida(data)) v.erro("data_manutencao", "Data inválida");
  const descricao = v.texto("descricao", entrada.descricao, "Descrição", { min: 5, max: 5000 });
  const custo = v.tentar("custo", () => paraDinheiro(entrada.custo));
  v.verificar();
  return { id_dispositivo: id_dispositivo!, id_chamado, data_manutencao: data, descricao: descricao!, custo: custo! };
}

export function formatarDinheiro(valor: number): string {
  return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

import { Validador } from "./errors";

/** Andares da empresa (linguagem ubíqua). */
export const ANDARES: Record<number, string> = {
  1: "1º — Recepção e RH",
  2: "2º — Laboratórios",
  3: "3º — TI e servidores",
  4: "4º — Gerência e Comercial",
};

export interface Departamento {
  id_departamento: number;
  nome: string;
  andar: number;
}

export type DadosDepartamento = Omit<Departamento, "id_departamento">;

export function validarDepartamento(entrada: Record<string, unknown>): DadosDepartamento {
  const v = new Validador();
  const nome = v.texto("nome", entrada.nome, "Nome", { min: 2, max: 80 });
  const andar = v.inteiro("andar", entrada.andar, "Andar", { min: 1, max: 4 });
  v.verificar();
  return { nome: nome!, andar: andar! };
}

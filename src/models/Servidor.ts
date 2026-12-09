import { Validador } from "./errors";

export const AMBIENTES = ["PRODUCAO", "TESTE"] as const;
export type Ambiente = (typeof AMBIENTES)[number];
export const ROTULO_AMBIENTE: Record<Ambiente, string> = { PRODUCAO: "Produção", TESTE: "Teste" };

export interface Servidor {
  id_servidor: number;
  id_dispositivo: number;
  sistema_operacional: string;
  servico: string;
  ambiente: Ambiente;
}

export type DadosServidor = Omit<Servidor, "id_servidor">;

/** RF09: servidor ligado a um dispositivo, com sistema operacional, serviço e ambiente. */
export function validarServidor(entrada: Record<string, unknown>): DadosServidor {
  const v = new Validador();
  const id_dispositivo = v.inteiro("id_dispositivo", entrada.id_dispositivo, "Dispositivo", { min: 1 });
  const sistema_operacional = v.texto("sistema_operacional", entrada.sistema_operacional, "Sistema operacional", { min: 2, max: 60 });
  const servico = v.texto("servico", entrada.servico, "Serviço", { min: 2, max: 120 });
  const ambiente = v.opcao("ambiente", entrada.ambiente, "Ambiente", AMBIENTES);
  v.verificar();
  return { id_dispositivo: id_dispositivo!, sistema_operacional: sistema_operacional!, servico: servico!, ambiente: ambiente! };
}

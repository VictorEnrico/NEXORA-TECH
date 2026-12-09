import { EnderecoMac } from "./EnderecoMac";
import { Validador } from "./errors";

export const STATUS_DISPOSITIVO = ["ATIVO", "EM_MANUTENCAO", "INATIVO"] as const;
export type StatusDispositivo = (typeof STATUS_DISPOSITIVO)[number];

export const ROTULO_STATUS_DISPOSITIVO: Record<StatusDispositivo, string> = {
  ATIVO: "Ativo",
  EM_MANUTENCAO: "Em manutenção",
  INATIVO: "Inativo",
};

export interface Dispositivo {
  id_dispositivo: number;
  nome: string;
  id_tipo: number;
  modelo: string;
  mac: string;
  andar: number;
  sala: string | null;
  id_departamento: number;
  id_vlan: number;
  status: StatusDispositivo;
}

export type DadosDispositivo = Omit<Dispositivo, "id_dispositivo" | "status">;

/** RF06: tipo, modelo, MAC, andar (e sala), departamento e VLAN. */
export function validarDispositivo(entrada: Record<string, unknown>): DadosDispositivo {
  const v = new Validador();
  const nome = v.texto("nome", entrada.nome, "Nome (hostname)", { min: 2, max: 60 });
  const id_tipo = v.inteiro("id_tipo", entrada.id_tipo, "Tipo", { min: 1 });
  const modelo = v.texto("modelo", entrada.modelo, "Modelo", { min: 2, max: 80 });
  const mac = v.tentar("mac", () => EnderecoMac.criar(String(entrada.mac ?? "")).valor);
  const andar = v.inteiro("andar", entrada.andar, "Andar", { min: 1, max: 4 });
  const sala = v.texto("sala", entrada.sala, "Sala", { max: 30, opcional: true });
  const id_departamento = v.inteiro("id_departamento", entrada.id_departamento, "Departamento", { min: 1 });
  const id_vlan = v.inteiro("id_vlan", entrada.id_vlan, "VLAN", { min: 1 });
  v.verificar();
  return { nome: nome!, id_tipo: id_tipo!, modelo: modelo!, mac: mac!, andar: andar!, sala, id_departamento: id_departamento!, id_vlan: id_vlan! };
}

/**
 * RF08 + invariante "dispositivo com manutenção em aberto fica em manutenção":
 * com manutenção aberta o técnico não pode marcar o dispositivo como ativo.
 */
export function validarMudancaStatus(novo: unknown, temManutencaoAberta: boolean): StatusDispositivo {
  if (!STATUS_DISPOSITIVO.includes(novo as StatusDispositivo)) throw new Error("Status de dispositivo inválido");
  const status = novo as StatusDispositivo;
  if (temManutencaoAberta && status === "ATIVO") {
    throw new Error("O dispositivo tem manutenção em aberto: conclua a manutenção antes de marcá-lo como ativo");
  }
  return status;
}

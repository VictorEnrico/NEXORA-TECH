import { Validador } from "./errors";
import { normalizarIp, SubRede } from "./Ipv4";

export interface Vlan {
  id_vlan: number;
  nome: string;
  sub_rede: string;
  mascara: string;
  gateway: string;
  finalidade: string;
}

export function subRedeDa(vlan: Pick<Vlan, "sub_rede" | "mascara">): SubRede {
  return new SubRede(vlan.sub_rede, vlan.mascara);
}

/** RF10: VLAN com número, sub-rede, máscara, gateway dentro da sub-rede e finalidade. */
export function validarVlan(entrada: Record<string, unknown>): Vlan {
  const v = new Validador();
  const id_vlan = v.inteiro("id_vlan", entrada.id_vlan, "Número da VLAN", { min: 1, max: 4094 });
  const nome = v.texto("nome", entrada.nome, "Nome", { min: 2, max: 60 });
  const finalidade = v.texto("finalidade", entrada.finalidade, "Finalidade", { min: 3, max: 160 });
  const sub_rede = v.tentar("sub_rede", () => normalizarIp(String(entrada.sub_rede ?? "")));
  const mascara = v.tentar("mascara", () => normalizarIp(String(entrada.mascara ?? "")));
  const gateway = v.tentar("gateway", () => normalizarIp(String(entrada.gateway ?? "")));
  if (sub_rede && mascara) {
    const rede = v.tentar("sub_rede", () => new SubRede(sub_rede, mascara));
    if (rede && gateway && !rede.contemHost(gateway)) v.erro("gateway", "O gateway precisa estar dentro da sub-rede");
  }
  v.verificar();
  return { id_vlan: id_vlan!, nome: nome!, sub_rede: sub_rede!, mascara: mascara!, gateway: gateway!, finalidade: finalidade! };
}

/**
 * RF12 / invariante: um IP só pode ser atribuído se estiver dentro da sub-rede da VLAN
 * e não for o gateway. A checagem "livre" fica no serviço, que consulta o banco.
 */
export function validarIpNaVlan(vlan: Vlan, ip: string): string {
  const normalizado = normalizarIp(ip);
  if (!subRedeDa(vlan).contemHost(normalizado)) {
    throw new Error(`O IP ${normalizado} está fora da sub-rede da VLAN ${vlan.id_vlan} (${subRedeDa(vlan).cidr})`);
  }
  if (normalizado === vlan.gateway) throw new Error(`O IP ${normalizado} é o gateway da VLAN`);
  return normalizado;
}

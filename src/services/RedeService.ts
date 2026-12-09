import { Database } from "../database/Database";
import { EventBus } from "../events/EventBus";
import { BusinessRuleError, ConflictError, ValidationError } from "../models/errors";
import { subRedeDa, validarIpNaVlan, validarVlan } from "../models/Vlan";
import { DispositivoRepository } from "../repositories/DispositivoRepository";
import { VlanRepository } from "../repositories/VlanRepository";
import { comConflito, existe } from "./util";

/** Contexto Rede: VLANs (RF10) e atribuição/liberação de IPs (RF11, RF12). */
export class RedeService {
  constructor(private db: Database, private vlans: VlanRepository, private dispositivos: DispositivoRepository, private eventos: EventBus) {}

  listar() {
    return this.vlans.listar();
  }

  async buscar(id: number) {
    const vlan = existe(await this.vlans.buscar(id), "VLAN");
    return { ...vlan, cidr: subRedeDa(vlan).cidr };
  }

  listarIps(idVlan: number) {
    return this.vlans.listarIps(idVlan);
  }

  listarIpsDoDispositivo(idDispositivo: number) {
    return this.vlans.listarIpsDoDispositivo(idDispositivo);
  }

  async criar(entrada: Record<string, unknown>) {
    const v = validarVlan(entrada);
    await comConflito(() => this.vlans.criar(v), "Já existe uma VLAN com esse número ou sub-rede", "id_vlan");
    return v;
  }

  async atualizar(id: number, entrada: Record<string, unknown>) {
    await this.buscar(id);
    const v = validarVlan({ ...entrada, id_vlan: id });
    const emUso = await this.vlans.listarIps(id);
    const fora = emUso.filter((ip) => !subRedeDa(v).contemHost(ip.endereco));
    if (fora.length) {
      throw new BusinessRuleError(`Libere os IPs fora da nova sub-rede antes: ${fora.map((i) => i.endereco).join(", ")}`, { sub_rede: "Há IPs em uso fora da nova sub-rede" });
    }
    await comConflito(() => this.vlans.atualizar(id, v), "Já existe uma VLAN com essa sub-rede", "sub_rede");
    return v;
  }

  /**
   * RF11 + RF12: atribui um IP da VLAN a um dispositivo.
   * Recusa IP fora da sub-rede (422) e IP já em uso (409); publica IPAtribuido.
   */
  async atribuirIp(idVlan: number, entrada: Record<string, unknown>) {
    const vlan = existe(await this.vlans.buscar(idVlan), "VLAN");
    const idDispositivo = Number(entrada.id_dispositivo);
    if (!Number.isInteger(idDispositivo) || !(await this.dispositivos.buscar(idDispositivo))) {
      throw new ValidationError("Dispositivo inválido", { id_dispositivo: "Escolha um dispositivo" });
    }
    let endereco: string;
    try {
      endereco = validarIpNaVlan(vlan, String(entrada.endereco ?? ""));
    } catch (e) {
      throw new ValidationError((e as Error).message, { endereco: (e as Error).message });
    }
    const mensagemEmUso = `O IP ${endereco} já está em uso`;
    await this.db.transaction(async (tx) => {
      const existente = await this.vlans.buscarIp(endereco, tx);
      if (existente?.id_dispositivo) throw new ConflictError(mensagemEmUso, { endereco: mensagemEmUso });
      if (existente) {
        if (!(await this.vlans.ocuparIp(existente.id_ip, idVlan, idDispositivo, tx))) throw new ConflictError(mensagemEmUso, { endereco: mensagemEmUso });
      } else {
        await comConflito(() => this.vlans.inserirIp(idVlan, endereco, idDispositivo, tx), mensagemEmUso, "endereco");
      }
      await this.eventos.publish("IPAtribuido", { endereco, id_dispositivo: idDispositivo, id_vlan: idVlan }, tx);
    });
    return { endereco, id_vlan: idVlan, id_dispositivo: idDispositivo };
  }

  async liberarIp(idVlan: number, idIp: number) {
    const ip = existe(await this.vlans.buscarIpPorId(idIp), "Endereço IP");
    if (ip.id_vlan !== idVlan) throw new ValidationError("O IP não pertence a essa VLAN");
    await this.vlans.liberarIp(idIp);
    return ip;
  }

  /** Dispositivos que podem receber IP desta VLAN (os ligados a ela). */
  async dispositivosDaVlan(idVlan: number) {
    return (await this.dispositivos.filtrar({ id_vlan: idVlan }, 1, 1000)).itens;
  }
}

import { ipNoCidr, mascaraParaPrefixo, SubRede } from "../../src/models/Ipv4";
import { validarIpNaVlan, validarVlan, Vlan } from "../../src/models/Vlan";
import { ValidationError } from "../../src/models/errors";

const vlan40: Vlan = {
  id_vlan: 40,
  nome: "Servidores",
  sub_rede: "192.168.40.0",
  mascara: "255.255.255.0",
  gateway: "192.168.40.1",
  finalidade: "Servidores",
};

describe("Rede (RF10–RF12)", () => {
  it("U03: aceita 192.168.40.25 e recusa 192.168.50.10 na VLAN 40", () => {
    expect(validarIpNaVlan(vlan40, "192.168.40.25")).toBe("192.168.40.25");
    expect(() => validarIpNaVlan(vlan40, "192.168.50.10")).toThrow(/fora da sub-rede/);
  });

  it("recusa endereço de rede, broadcast, gateway e IP malformado", () => {
    expect(() => validarIpNaVlan(vlan40, "192.168.40.0")).toThrow();
    expect(() => validarIpNaVlan(vlan40, "192.168.40.255")).toThrow();
    expect(() => validarIpNaVlan(vlan40, "192.168.40.1")).toThrow(/gateway/);
    expect(() => validarIpNaVlan(vlan40, "192.168.40.300")).toThrow(/inválido/);
    expect(() => validarIpNaVlan(vlan40, "192.168.040.5")).toThrow(/inválido/);
  });

  it("converte máscaras e recusa máscara não contígua", () => {
    expect(mascaraParaPrefixo("255.255.255.0")).toBe(24);
    expect(mascaraParaPrefixo("255.255.252.0")).toBe(22);
    expect(() => mascaraParaPrefixo("255.0.255.0")).toThrow();
  });

  it("calcula a sub-rede", () => {
    const s = new SubRede("10.0.4.0", "255.255.252.0");
    expect(s.cidr).toBe("10.0.4.0/22");
    expect(s.contemHost("10.0.7.254")).toBe(true);
    expect(() => new SubRede("10.0.5.0", "255.255.252.0")).toThrow(/endereço de rede/);
  });

  it("valida o cadastro de VLAN com gateway dentro da sub-rede", () => {
    expect(validarVlan({ ...vlan40 })).toEqual(vlan40);
    expect(() => validarVlan({ ...vlan40, gateway: "192.168.41.1" })).toThrow(ValidationError);
  });

  it("testa IP em CIDR (RNF07)", () => {
    expect(ipNoCidr("192.168.10.33", "192.168.10.0/24")).toBe(true);
    expect(ipNoCidr("192.168.60.5", "192.168.10.0/24")).toBe(false);
    expect(ipNoCidr("lixo", "192.168.10.0/24")).toBe(false);
  });
});

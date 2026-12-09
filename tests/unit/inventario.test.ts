import { EnderecoMac } from "../../src/models/EnderecoMac";
import { validarDispositivo, validarMudancaStatus } from "../../src/models/Dispositivo";
import { paraDinheiro, validarManutencao } from "../../src/models/Manutencao";
import { validarServidor } from "../../src/models/Servidor";
import { validarServicoTI } from "../../src/models/ServicoTI";
import { pode } from "../../src/models/Perfil";
import { ValidationError } from "../../src/models/errors";

describe("Inventário, manutenção e serviços (RF06–RF09, RF19, RF21)", () => {
  it("normaliza MAC", () => {
    expect(EnderecoMac.criar("aabb.ccdd.eeff").valor).toBe("AA:BB:CC:DD:EE:FF");
    expect(EnderecoMac.criar("00-1a-2b-3c-4d-5e").valor).toBe("00:1A:2B:3C:4D:5E");
    expect(() => EnderecoMac.criar("00:1a:2b")).toThrow();
  });

  it("valida dispositivo", () => {
    const d = validarDispositivo({ nome: "SW-3A", id_tipo: 1, modelo: "Cisco 2960", mac: "001122334455", andar: 3, id_departamento: 2, id_vlan: 40 });
    expect(d.mac).toBe("00:11:22:33:44:55");
    expect(d.sala).toBeNull();
    expect(() => validarDispositivo({ nome: "x" })).toThrow(ValidationError);
  });

  it("não deixa marcar como ativo com manutenção aberta", () => {
    expect(validarMudancaStatus("INATIVO", true)).toBe("INATIVO");
    expect(() => validarMudancaStatus("ATIVO", true)).toThrow(/manutenção em aberto/);
    expect(validarMudancaStatus("ATIVO", false)).toBe("ATIVO");
    expect(() => validarMudancaStatus("QUEBRADO", false)).toThrow();
  });

  it("U05: recusa manutenção com custo -50,00", () => {
    expect(() => paraDinheiro("-50,00")).toThrow(/negativo/);
    try {
      validarManutencao({ id_dispositivo: 1, data_manutencao: "2026-12-01", descricao: "Troca da fonte", custo: "-50,00" });
      throw new Error("deveria falhar");
    } catch (e) {
      expect(e).toBeInstanceOf(ValidationError);
      expect((e as ValidationError).campos.custo).toMatch(/negativo/);
    }
  });

  it("converte valores em reais", () => {
    expect(paraDinheiro("1.234,56")).toBe(1234.56);
    expect(paraDinheiro("R$ 80")).toBe(80);
    expect(paraDinheiro(0)).toBe(0);
    expect(() => paraDinheiro("12,345")).toThrow();
    expect(() => validarManutencao({ id_dispositivo: 1, data_manutencao: "2026-02-30", descricao: "Troca", custo: 1 })).toThrow();
  });

  it("valida servidor e serviço de TI", () => {
    expect(validarServidor({ id_dispositivo: 4, sistema_operacional: "Ubuntu 24.04", servico: "DNS", ambiente: "PRODUCAO" }).ambiente).toBe("PRODUCAO");
    expect(() => validarServidor({ id_dispositivo: 4, sistema_operacional: "Ubuntu", servico: "DNS", ambiente: "HML" })).toThrow();
    expect(validarServicoTI({ nome: "E-mail", id_departamento: 3, criticidade: "ALTA" }).descricao).toBeNull();
  });

  it("U06: perfil FUNCIONARIO não pode cadastrar dispositivo (RNF05)", () => {
    expect(pode("FUNCIONARIO", "inventario:gerenciar")).toBe(false);
    expect(pode("FUNCIONARIO", "inventario:ver")).toBe(false);
    expect(pode("FUNCIONARIO", "rede:ver")).toBe(false);
    expect(pode("ADMIN", "inventario:gerenciar")).toBe(true);
    expect(pode("TECNICO", "inventario:alterar-status")).toBe(true);
    expect(pode("GESTOR", "relatorios:ver")).toBe(true);
    expect(pode(undefined, "chamado:abrir")).toBe(false);
  });
});

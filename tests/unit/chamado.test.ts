import { Chamado, validarNovoChamado } from "../../src/models/Chamado";
import { BusinessRuleError, ValidationError } from "../../src/models/errors";

const T0 = "2026-12-01 09:00:00";
const novo = () => Chamado.abrir({ assunto: "Impressora parada", descricao: "Não imprime nada", id_dispositivo: null }, 7, T0);

describe("Chamado (RF13–RF16)", () => {
  it("abre com status aberto e data de abertura", () => {
    const c = novo().snapshot;
    expect(c.status).toBe("ABERTO");
    expect(c.data_abertura).toBe(T0);
    expect(c.id_solicitante).toBe(7);
    expect(c.prioridade).toBeNull();
  });

  it("U01: não fecha um chamado que está aberto", () => {
    const c = novo();
    expect(() => c.mudarStatus("FECHADO", T0)).toThrow(/resolvido/);
  });

  it("U02: não edita um chamado já fechado", () => {
    const c = novo();
    c.assumir(3);
    c.mudarStatus("RESOLVIDO", "2026-12-01 10:00:00");
    c.mudarStatus("FECHADO", "2026-12-01 11:00:00");
    expect(() => c.definirPrioridade("ALTA")).toThrow(BusinessRuleError);
    expect(() => c.mudarStatus("EM_ATENDIMENTO", T0)).toThrow(/fechado/i);
    expect(() => c.assumir(4)).toThrow(/fechado/i);
    expect(() => c.garantirPodeVincularServico()).toThrow(/fechado/i);
    expect(c.snapshot.data_fechamento).toBe("2026-12-01 11:00:00");
  });

  it("técnico assume, define prioridade e o chamado vai para em atendimento (RF14)", () => {
    const c = novo();
    c.assumir(3);
    c.definirPrioridade("CRITICA");
    expect(c.snapshot).toMatchObject({ id_tecnico: 3, prioridade: "CRITICA", status: "EM_ATENDIMENTO" });
  });

  it("recusa prioridade fora da lista", () => {
    expect(() => novo().definirPrioridade("URGENTE")).toThrow(/Prioridade/);
  });

  it("exige técnico para ir a em atendimento", () => {
    expect(() => novo().mudarStatus("EM_ATENDIMENTO", T0)).toThrow(/técnico/);
  });

  it("grava data de resolução e limpa ao reabrir", () => {
    const c = novo();
    c.assumir(3);
    c.mudarStatus("RESOLVIDO", "2026-12-01 10:00:00");
    expect(c.snapshot.data_resolucao).toBe("2026-12-01 10:00:00");
    c.mudarStatus("EM_ATENDIMENTO", "2026-12-01 10:30:00");
    expect(c.snapshot.data_resolucao).toBeNull();
  });

  it("devolver para aberto tira o técnico", () => {
    const c = novo();
    c.assumir(3);
    c.mudarStatus("ABERTO", T0);
    expect(c.snapshot.id_tecnico).toBeNull();
  });

  it("recusa status desconhecido e ignora mudança para o mesmo status", () => {
    const c = novo();
    expect(() => c.mudarStatus("PENDENTE", T0)).toThrow(/Status inválido/);
    c.mudarStatus("ABERTO", T0);
    expect(c.snapshot.status).toBe("ABERTO");
  });

  it("valida os campos de abertura", () => {
    expect(() => validarNovoChamado({ assunto: "", descricao: "" })).toThrow(ValidationError);
    expect(validarNovoChamado({ assunto: " Wi-Fi ", descricao: "Sem conexão no 2º andar", id_dispositivo: "" })).toEqual({
      assunto: "Wi-Fi",
      descricao: "Sem conexão no 2º andar",
      id_dispositivo: null,
    });
  });
});

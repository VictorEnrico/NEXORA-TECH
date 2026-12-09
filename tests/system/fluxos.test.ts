import { Ambiente, idDispositivo, logar, montarAmbiente } from "../helpers";
import { hoje } from "../../src/utils/datas";

/**
 * Fluxos S01–S03 pela mesma API que a interface usa. (O plano prevê Playwright no navegador;
 * estes testes cobrem as mesmas etapas no CI sem precisar de navegador.)
 */
let amb: Ambiente;
beforeEach(async () => {
  amb = await montarAmbiente();
});
afterEach(async () => {
  await amb.db.close();
});
const J = { Accept: "application/json" };

describe("Sistema", () => {
  it("S01: abre → técnico assume e prioriza → manutenção → resolve → fecha → funcionário vê fechado", async () => {
    const func = await logar(amb.app, "funcionario");
    const tec = await logar(amb.app, "tecnico");
    const idImp = await idDispositivo(amb.db, "IMP-RH-01");

    const aberto = await func.post("/chamados").set(J).send({ assunto: "Impressora com manchas", descricao: "As folhas saem manchadas", id_dispositivo: idImp });
    expect(aberto.status).toBe(201);
    const id = aberto.body.id_chamado;

    // U01 na API: fechar sem resolver
    expect((await tec.post(`/chamados/${id}/status`).set(J).send({ status: "FECHADO" })).status).toBe(422);

    const assumido = await tec.post(`/chamados/${id}/assumir`).set(J).send({ prioridade: "ALTA" });
    expect(assumido.status).toBe(200);
    expect(assumido.body).toMatchObject({ status: "EM_ATENDIMENTO", prioridade: "ALTA", tecnico: "Cauã William" });

    const man = await tec.post("/manutencoes").set(J).send({ id_dispositivo: idImp, id_chamado: id, data_manutencao: hoje(), descricao: "Limpeza do fusor", custo: "120,00" });
    expect(man.status).toBe(201);
    await tec.post(`/manutencoes/${man.body.id_manutencao}/concluir`).set(J).send({});

    const resolvido = await tec.post(`/chamados/${id}/status`).set(J).send({ status: "RESOLVIDO" });
    expect(resolvido.body.data_resolucao).not.toBeNull();
    const fechado = await tec.post(`/chamados/${id}/status`).set(J).send({ status: "FECHADO" });
    expect(fechado.status).toBe(200);
    expect(fechado.body.data_fechamento).not.toBeNull();

    // U02 na API: chamado fechado não muda
    expect((await tec.post(`/chamados/${id}/prioridade`).set(J).send({ prioridade: "BAIXA" })).status).toBe(422);

    const historico = await func.get("/chamados").set(J);
    const meu = historico.body.find((c: { id_chamado: number }) => c.id_chamado === id);
    expect(meu).toMatchObject({ status: "FECHADO" });
    expect(meu.data_abertura && meu.data_resolucao && meu.data_fechamento).toBeTruthy();
  });

  it("S02: admin cadastra departamento, funcionário e usuário → o novo usuário entra com o perfil certo", async () => {
    const admin = await logar(amb.app, "admin");
    const dep = await admin.post("/departamentos").set(J).send({ nome: "Financeiro", andar: 4 });
    expect(dep.status).toBe(201);
    const f = await admin.post("/funcionarios").set(J).send({ nome: "Marina Costa", cpf: "111.444.777-35", email: "marina@nexora.example", id_departamento: dep.body.id_departamento });
    expect(f.status).toBe(201);
    const u = await admin.post("/usuarios").set(J).send({ id_funcionario: f.body.id_funcionario, login: "marina", perfil: "GESTOR", senha: "Marina2026" });
    expect(u.status).toBe(201);

    const marina = await logar(amb.app, "marina", "Marina2026");
    expect((await marina.get("/relatorios").set(J)).status).toBe(200);
    expect((await marina.get("/dispositivos").set(J)).status).toBe(403);
  });

  it("S03: gestor filtra os chamados do mês por departamento e os totais batem", async () => {
    const func = await logar(amb.app, "funcionario"); // Recursos Humanos
    const lucas = await logar(amb.app, "lucas"); // Laboratórios
    const antes = async (dep: string) => {
      const gestor = await logar(amb.app, "gestor");
      const id = (await amb.db.queryOne<{ id_departamento: number }>("SELECT id_departamento FROM DEPARTAMENTO WHERE nome = ?", [dep]))!.id_departamento;
      return (await gestor.get(`/relatorios?id_departamento=${id}`).set(J)).body;
    };
    const rhAntes = (await antes("Recursos Humanos")).total;
    const labAntes = (await antes("Laboratórios")).total;
    for (let i = 0; i < 3; i++) await func.post("/chamados").set(J).send({ assunto: `RH ${i}`, descricao: "Chamado de teste do relatório" });
    await lucas.post("/chamados").set(J).send({ assunto: "Lab", descricao: "Chamado de teste do relatório" });

    const rh = await antes("Recursos Humanos");
    expect(rh.total).toBe(rhAntes + 3);
    expect(rh.porDepartamento).toEqual([{ departamento: "Recursos Humanos", total: rhAntes + 3 }]);
    expect((await antes("Laboratórios")).total).toBe(labAntes + 1);

    const gestor = await logar(amb.app, "gestor");
    const geral = (await gestor.get("/relatorios").set(J)).body;
    expect(geral.total).toBe(geral.porDepartamento.reduce((s: number, r: { total: number }) => s + r.total, 0));
    expect(geral.custos.length).toBeGreaterThanOrEqual(0);
    expect((await gestor.get("/relatorios?inicio=2026-12-31&fim=2026-12-01").set(J)).status).toBe(422);
  });
});

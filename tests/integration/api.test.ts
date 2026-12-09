import request from "supertest";
import { Ambiente, idDispositivo, logar, montarAmbiente, SENHA } from "../helpers";

let amb: Ambiente;
beforeEach(async () => {
  amb = await montarAmbiente();
});
afterEach(async () => {
  await amb.db.close();
});

const JSON_ = { Accept: "application/json" };

describe("Integração (seção 4.2)", () => {
  it("I01: abre chamado ligado a um dispositivo existente → 201, data de abertura e status aberto", async () => {
    const func = await logar(amb.app, "funcionario");
    const idPc = await idDispositivo(amb.db, "PC-RH-01");
    const r = await func.post("/chamados").set(JSON_).send({ assunto: "PC não liga", descricao: "Apertei o botão e nada acontece", id_dispositivo: idPc });
    expect(r.status).toBe(201);
    const linha = await amb.db.queryOne<Record<string, unknown>>("SELECT * FROM CHAMADO WHERE id_chamado = ?", [r.body.id_chamado]);
    expect(linha).toMatchObject({ status: "ABERTO", id_dispositivo: idPc });
    expect(String(linha!.data_abertura)).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    expect(linha!.data_fechamento).toBeNull();
  });

  it("I01 (erro): recusa chamado sem assunto (422) e dispositivo de outro departamento", async () => {
    const func = await logar(amb.app, "funcionario");
    expect((await func.post("/chamados").set(JSON_).send({ assunto: "", descricao: "x" })).status).toBe(422);
    const idLab = await idDispositivo(amb.db, "PC-LAB-01");
    const r = await func.post("/chamados").set(JSON_).send({ assunto: "Teste", descricao: "Dispositivo de outro setor", id_dispositivo: idLab });
    expect(r.status).toBe(422);
    expect(r.body.campos.id_dispositivo).toBeDefined();
  });

  it("I02: registrar manutenção põe o dispositivo em manutenção; concluir devolve para ativo", async () => {
    const tec = await logar(amb.app, "tecnico");
    const id = await idDispositivo(amb.db, "PC-LAB-01");
    const r = await tec.post("/manutencoes").set(JSON_).send({ id_dispositivo: id, data_manutencao: "2026-12-01", descricao: "Troca de memória RAM", custo: "320,00" });
    expect(r.status).toBe(201);
    const status = async () => (await amb.db.queryOne<{ status: string }>("SELECT status FROM DISPOSITIVO_REDE WHERE id_dispositivo = ?", [id]))!.status;
    expect(await status()).toBe("EM_MANUTENCAO");
    // com manutenção aberta não dá para marcar como ativo
    expect((await tec.post(`/dispositivos/${id}/status`).set(JSON_).send({ status: "ATIVO" })).status).toBe(422);
    expect((await tec.post(`/manutencoes/${r.body.id_manutencao}/concluir`).set(JSON_).send({})).status).toBe(200);
    expect(await status()).toBe("ATIVO");
    // RF20: histórico
    const det = await tec.get(`/dispositivos/${id}`).set(JSON_);
    expect(det.body.manutencoes).toHaveLength(1);
  });

  it("I02 (erro): manutenção com custo negativo → 422", async () => {
    const tec = await logar(amb.app, "tecnico");
    const id = await idDispositivo(amb.db, "PC-LAB-01");
    const r = await tec.post("/manutencoes").set(JSON_).send({ id_dispositivo: id, data_manutencao: "2026-12-01", descricao: "Troca", custo: "-50,00" });
    expect(r.status).toBe(422);
    expect(r.body.campos.custo).toMatch(/negativo/);
  });

  it("I03: o mesmo IP para dois dispositivos → o segundo recebe 409; IP fora da sub-rede → 422", async () => {
    const admin = await logar(amb.app, "admin");
    const a = await idDispositivo(amb.db, "PC-RH-01");
    const b = await idDispositivo(amb.db, "IMP-RH-01");
    expect((await admin.post("/vlans/10/ips").set(JSON_).send({ endereco: "192.168.10.50", id_dispositivo: a })).status).toBe(201);
    expect((await admin.post("/vlans/10/ips").set(JSON_).send({ endereco: "192.168.10.50", id_dispositivo: b })).status).toBe(409);
    expect((await admin.post("/vlans/10/ips").set(JSON_).send({ endereco: "192.168.50.10", id_dispositivo: b })).status).toBe(422);
    // liberar e reatribuir
    const ip = await amb.db.queryOne<{ id_ip: number }>("SELECT id_ip FROM ENDERECO_IP WHERE endereco = '192.168.10.50'");
    expect((await admin.post(`/vlans/10/ips/${ip!.id_ip}/liberar`).set(JSON_).send({})).status).toBe(200);
    expect((await admin.post("/vlans/10/ips").set(JSON_).send({ endereco: "192.168.10.50", id_dispositivo: b })).status).toBe(201);
  });

  it("I04: 5 senhas erradas seguidas bloqueiam; a 6ª, mesmo correta, é recusada por 15 min", async () => {
    const tentar = (senha: string) => request(amb.app).post("/login").set(JSON_).send({ login: "funcionario", senha });
    for (let i = 0; i < 4; i++) expect((await tentar("errada123")).status).toBe(401);
    expect((await tentar("errada123")).status).toBe(429);
    expect((await tentar(SENHA)).status).toBe(429);
    amb.relogio.agora = new Date(Date.now() + 14 * 60_000);
    expect((await tentar(SENHA)).status).toBe(429);
    amb.relogio.agora = new Date(Date.now() + 16 * 60_000);
    expect((await tentar(SENHA)).status).toBe(200);
  });

  it("I05: funcionário pede o chamado de outra pessoa → 403 (e inventário/VLANs também)", async () => {
    const beatriz = await logar(amb.app, "funcionario");
    const criado = await beatriz.post("/chamados").set(JSON_).send({ assunto: "Monitor piscando", descricao: "Desde ontem pela manhã" });
    const lucas = await logar(amb.app, "lucas");
    expect((await lucas.get(`/chamados/${criado.body.id_chamado}`).set(JSON_)).status).toBe(403);
    expect((await beatriz.get(`/chamados/${criado.body.id_chamado}`).set(JSON_)).status).toBe(200);
    for (const rota of ["/dispositivos", "/vlans", "/chamados/fila", "/relatorios", "/usuarios"]) {
      expect((await lucas.get(rota).set(JSON_)).status).toBe(403);
    }
    expect((await lucas.post("/dispositivos").set(JSON_).send({})).status).toBe(403);
  });

  it("I06: senha_hash gravada com bcrypt ($2b$, custo ≥ 10) e sem a senha", async () => {
    const admin = await logar(amb.app, "admin");
    const f = await admin.post("/funcionarios").set(JSON_).send({ nome: "Carla Dias", cpf: "529.982.247-25", email: "carla@nexora.example", id_departamento: 1 });
    expect(f.status).toBe(201);
    const senha = "SenhaForte123";
    const u = await admin.post("/usuarios").set(JSON_).send({ id_funcionario: f.body.id_funcionario, login: "carla", perfil: "FUNCIONARIO", senha });
    expect(u.status).toBe(201);
    const { senha_hash } = (await amb.db.queryOne<{ senha_hash: string }>("SELECT senha_hash FROM USUARIO_SISTEMA WHERE login = 'carla'"))!;
    expect(senha_hash.startsWith("$2b$")).toBe(true);
    expect(Number(senha_hash.split("$")[2])).toBeGreaterThanOrEqual(10);
    expect(senha_hash).not.toContain(senha);
  });

  it("RF05: CPF ou e-mail repetido → 409; cada funcionário tem no máximo um usuário", async () => {
    const admin = await logar(amb.app, "admin");
    const dados = { nome: "Carla Dias", cpf: "52998224725", email: "carla@nexora.example", id_departamento: 1 };
    expect((await admin.post("/funcionarios").set(JSON_).send(dados)).status).toBe(201);
    const dup = await admin.post("/funcionarios").set(JSON_).send({ ...dados, email: "outra@nexora.example" });
    expect(dup.status).toBe(409);
    expect(dup.body.campos.cpf).toBeDefined();
    const idAdminFunc = (await amb.db.queryOne<{ id_funcionario: number }>("SELECT id_funcionario FROM USUARIO_SISTEMA WHERE login = 'admin'"))!.id_funcionario;
    expect((await admin.post("/usuarios").set(JSON_).send({ id_funcionario: idAdminFunc, login: "admin2", perfil: "ADMIN", senha: "SenhaForte123" })).status).toBe(409);
  });

  it("FuncionarioDesligado desativa o usuário, que não entra mais", async () => {
    const admin = await logar(amb.app, "admin");
    const lucas = (await amb.db.queryOne<{ id_funcionario: number }>("SELECT id_funcionario FROM USUARIO_SISTEMA WHERE login = 'lucas'"))!.id_funcionario;
    expect((await admin.post(`/funcionarios/${lucas}/desligar`).set(JSON_).send({})).status).toBe(200);
    expect((await request(amb.app).post("/login").set(JSON_).send({ login: "lucas", senha: SENHA })).status).toBe(401);
  });

  it("RF03: o usuário redefine a própria senha", async () => {
    const func = await logar(amb.app, "funcionario");
    expect((await func.post("/conta/senha").set(JSON_).send({ senha_atual: "errada", nova_senha: "NovaSenha99", confirmacao: "NovaSenha99" })).status).toBe(422);
    expect((await func.post("/conta/senha").set(JSON_).send({ senha_atual: SENHA, nova_senha: "NovaSenha99", confirmacao: "NovaSenha99" })).status).toBe(200);
    await expect(logar(amb.app, "funcionario", "NovaSenha99")).resolves.toBeDefined();
  });

  it("RF18 e RNF12: vincula serviços e não existe rota para apagar chamados", async () => {
    const tec = await logar(amb.app, "tecnico");
    const idChamado = (await amb.db.queryOne<{ id_chamado: number }>("SELECT id_chamado FROM CHAMADO WHERE status = 'ABERTO'"))!.id_chamado;
    const servicos = await amb.db.query<{ id_servico: number }>("SELECT id_servico FROM SERVICO_TI ORDER BY id_servico LIMIT 2");
    const r = await tec.post(`/chamados/${idChamado}/servicos`).set(JSON_).send({ id_servico: servicos.map((s) => s.id_servico) });
    expect(r.status).toBe(200);
    expect(r.body).toHaveLength(2);
    expect((await tec.delete(`/chamados/${idChamado}`).set(JSON_).send({})).status).toBe(404);
  });

  it("formulário HTML sem token CSRF é recusado", async () => {
    const func = await logar(amb.app, "funcionario");
    const r = await func.post("/chamados").type("form").send({ assunto: "Teste", descricao: "Sem token csrf" });
    expect(r.status).toBe(403);
  });
});

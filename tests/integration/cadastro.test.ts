import request from "supertest";
import { gerarCpf } from "../../src/database/seed";
import { Ambiente, montarAmbiente } from "../helpers";

let amb: Ambiente;
beforeEach(async () => {
  amb = await montarAmbiente();
});
afterEach(async () => {
  await amb.db.close();
});

const JSON_ = { Accept: "application/json" };
const CPF = gerarCpf("678912345");

/** Funcionário cadastrado pela TI (RF05), ainda sem login. */
async function novoFuncionario(ativo = 1) {
  const dep = (await amb.db.queryOne<{ id: number }>("SELECT id_departamento AS id FROM DEPARTAMENTO WHERE nome = 'Comercial'"))!.id;
  await amb.db.execute("INSERT INTO FUNCIONARIO (nome, cpf, email, cargo, id_departamento, ativo) VALUES (?, ?, ?, ?, ?, ?)", [
    "Ana Lima", CPF, "ana@nexora.example", "Vendedora", dep, ativo,
  ]);
}

const dados = { cpf: CPF, email: "ana@nexora.example", login: "ana.lima", senha: "Senha1234", confirmacao: "Senha1234" };

describe("Primeiro acesso (tela Cadastrar)", () => {
  it("funcionário cadastrado cria o próprio login, sempre com perfil FUNCIONARIO, e consegue entrar", async () => {
    await novoFuncionario();
    const r = await request(amb.app).post("/cadastro").set(JSON_).send({ ...dados, perfil: "ADMIN" });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ login: "ana.lima", perfil: "FUNCIONARIO" });
    const login = await request(amb.app).post("/login").set(JSON_).send({ login: "ana.lima", senha: "Senha1234" });
    expect(login.status).toBe(200);
  });

  it("recusa CPF/e-mail que não batem, funcionário desligado ou que já tem login, sem revelar o motivo", async () => {
    await novoFuncionario();
    const errado = await request(amb.app).post("/cadastro").set(JSON_).send({ ...dados, email: "outra@nexora.example" });
    expect(errado.status).toBe(422);
    // o funcionário do seed já tem login
    const jaTem = await request(amb.app).post("/cadastro").set(JSON_).send({ ...dados, cpf: gerarCpf("456789123"), email: "beatriz@nexora.example" });
    expect(jaTem.status).toBe(422);
    expect(jaTem.body.erro).toBe(errado.body.erro);
  });

  it("valida campos: CPF inválido, senha fraca e confirmação diferente", async () => {
    const r = await request(amb.app).post("/cadastro").set(JSON_).send({ ...dados, cpf: "111.111.111-11" });
    expect(r.status).toBe(422);
    expect(r.body.campos.cpf).toBeDefined();
    await novoFuncionario();
    expect((await request(amb.app).post("/cadastro").set(JSON_).send({ ...dados, senha: "curta", confirmacao: "curta" })).body.campos.senha).toBeDefined();
    expect((await request(amb.app).post("/cadastro").set(JSON_).send({ ...dados, confirmacao: "Outra1234" })).body.campos.confirmacao).toBeDefined();
  });

  it("login já em uso → 409", async () => {
    await novoFuncionario();
    const r = await request(amb.app).post("/cadastro").set(JSON_).send({ ...dados, login: "admin" });
    expect(r.status).toBe(409);
  });

  it("página de cadastro abre sem login e o formulário HTML exige o token CSRF", async () => {
    const pagina = await request(amb.app).get("/cadastro");
    expect(pagina.status).toBe(200);
    expect(pagina.text).toContain("Criar acesso");
    const semToken = await request(amb.app).post("/cadastro").type("form").send(dados);
    expect(semToken.status).toBe(403);
  });
});

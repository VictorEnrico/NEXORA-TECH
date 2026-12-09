import request from "supertest";
import { Ambiente, logar, montarAmbiente } from "../helpers";

/**
 * Varredura de todas as telas: cada rota GET abre (200) para quem tem permissão,
 * devolve 403 para quem não tem e nunca quebra (500). Também confere as páginas públicas.
 */
let amb: Ambiente;
beforeAll(async () => {
  amb = await montarAmbiente();
});
afterAll(async () => {
  await amb.db.close();
});

const id = async (sql: string) => (await amb.db.queryOne<{ id: number }>(sql))!.id;

async function rotas() {
  const usuario = await id("SELECT MIN(id_usuario) AS id FROM USUARIO_SISTEMA");
  const dep = await id("SELECT MIN(id_departamento) AS id FROM DEPARTAMENTO");
  const func = await id("SELECT MIN(id_funcionario) AS id FROM FUNCIONARIO");
  const disp = await id("SELECT MIN(id_dispositivo) AS id FROM DISPOSITIVO_REDE");
  const serv = await id("SELECT MIN(id_servidor) AS id FROM SERVIDOR");
  const vlan = await id("SELECT MIN(id_vlan) AS id FROM VLAN");
  const servico = await id("SELECT MIN(id_servico) AS id FROM SERVICO_TI");
  return [
    "/painel", "/conta/senha",
    "/usuarios", "/usuarios/novo", `/usuarios/${usuario}/editar`,
    "/departamentos", "/departamentos/novo", `/departamentos/${dep}/editar`,
    "/funcionarios", "/funcionarios/novo", `/funcionarios/${func}/editar`,
    "/dispositivos", "/dispositivos/novo", `/dispositivos/${disp}`, `/dispositivos/${disp}/editar`,
    "/servidores", "/servidores/novo", `/servidores/${serv}/editar`,
    "/vlans", "/vlans/nova", `/vlans/${vlan}`, `/vlans/${vlan}/editar`,
    "/chamados", "/chamados/novo", "/chamados/fila",
    "/manutencoes/nova",
    "/servicos", "/servicos/novo", `/servicos/${servico}/editar`,
    "/relatorios",
  ];
}

describe("Todas as telas", () => {
  it("páginas públicas abrem: site, sobre nós, login, cadastro, logo, CSS e JS", async () => {
    for (const url of ["/", "/sobre.html", "/login", "/cadastro", "/img/logo.svg", "/css/style.css", "/css/app.css", "/js/script.js", "/js/app.js", "/js/tema.js"]) {
      const r = await request(amb.app).get(url);
      expect([url, r.status]).toEqual([url, 200]);
    }
  });

  it("sem login, as telas internas mandam para o login", async () => {
    for (const url of await rotas()) {
      const r = await request(amb.app).get(url);
      expect([url, r.status, r.headers.location]).toEqual([url, 303, `/login?volta=${encodeURIComponent(url)}`]);
    }
  });

  it.each(["admin", "tecnico", "gestor", "funcionario"])("perfil %s: cada tela abre (200) ou é negada (403), nunca quebra", async (login) => {
    const agente = await logar(amb.app, login);
    const abertas: string[] = [];
    for (const url of await rotas()) {
      const r = await agente.get(url);
      expect([url, [200, 403].includes(r.status)]).toEqual([url, true]);
      if (r.status === 200) {
        expect(r.text).toContain('class="marca-logo"');
        abertas.push(url);
      }
    }
    // todo perfil tem pelo menos o painel, a troca de senha e o abrir chamado
    expect(abertas).toEqual(expect.arrayContaining(["/painel", "/conta/senha", "/chamados/novo"]));
    // o administrador acessa todas as telas
    if (login === "admin") expect(abertas).toEqual(await rotas());
  });

  it("detalhe de um chamado abre para o técnico", async () => {
    const chamado = await id("SELECT MIN(id_chamado) AS id FROM CHAMADO");
    const tec = await logar(amb.app, "tecnico");
    expect((await tec.get(`/chamados/${chamado}`)).status).toBe(200);
  });
});

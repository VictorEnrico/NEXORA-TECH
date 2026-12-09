import { env } from "../config/env";
import { AuthService } from "../services/AuthService";
import { agora } from "../utils/datas";
import { Database } from "./Database";

/** Senha dos usuários de demonstração quando SEED_PASSWORD não é definido (só fora de produção). */
export const SENHA_PADRAO_DEV = "Nexora2026";

/** Gera um CPF válido (fictício) a partir de 9 dígitos. */
export function gerarCpf(base9: string): string {
  const dv = (base: string, peso: number) => {
    const r = ([...base].reduce((s, d, i) => s + Number(d) * (peso - i), 0) * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const d1 = dv(base9, 10);
  return base9 + d1 + dv(base9 + d1, 11);
}

/** Dados fictícios: 4 andares, VLANs da documentação de redes, perfis de demonstração. */
export async function seed(db: Database, opts: { somenteSeVazio?: boolean } = {}): Promise<boolean> {
  const existe = await db.queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM DEPARTAMENTO");
  if (opts.somenteSeVazio && Number(existe?.total) > 0) return false;

  const senha = env.seedPassword || (env.isProduction ? "" : SENHA_PADRAO_DEV);
  if (!senha) throw new Error("Defina SEED_PASSWORD para rodar o seed em produção");
  const hash = await AuthService.hash(senha);

  await db.transaction(async (tx) => {
    const ins = async (sql: string, p: (string | number | null)[]) => (await tx.execute(sql, p)).insertId;

    const dep: Record<string, number> = {};
    for (const [nome, andar] of [
      ["Recepção", 1], ["Recursos Humanos", 1], ["Laboratórios", 2], ["Tecnologia da Informação", 3], ["Gerência", 4], ["Comercial", 4],
    ] as const) dep[nome] = await ins("INSERT INTO DEPARTAMENTO (nome, andar) VALUES (?, ?)", [nome, andar]);

    for (const [id, nome, finalidade] of [
      [10, "Recepção e RH", "Estações do 1º andar: recepção e RH"],
      [20, "Laboratórios", "Estações e bancadas dos laboratórios do 2º andar"],
      [30, "TI", "Estações da equipe de TI no 3º andar"],
      [40, "Servidores", "Servidores de aplicação, banco, DNS e web (3º andar)"],
      [50, "Gerência e Comercial", "Estações do 4º andar"],
      [60, "Visitantes", "Wi-Fi de visitantes, sem acesso aos sistemas internos"],
    ] as const) {
      await tx.execute("INSERT INTO VLAN (id_vlan, nome, sub_rede, mascara, gateway, finalidade) VALUES (?, ?, ?, ?, ?, ?)", [
        id, nome, `192.168.${id}.0`, "255.255.255.0", `192.168.${id}.1`, finalidade,
      ]);
    }

    const tipo: Record<string, number> = {};
    for (const nome of ["Switch", "Roteador", "Access Point", "Firewall", "Servidor", "PC", "Impressora"]) {
      tipo[nome] = await ins("INSERT INTO TIPO_DISPOSITIVO (nome) VALUES (?)", [nome]);
    }

    const func = async (nome: string, base: string, email: string, cargo: string, d: string) =>
      ins("INSERT INTO FUNCIONARIO (nome, cpf, email, cargo, id_departamento, ativo) VALUES (?, ?, ?, ?, ?, 1)", [nome, gerarCpf(base), email, cargo, dep[d]]);
    const fAdmin = await func("Victor Enrico Monteiro", "123456789", "victor@nexora.example", "Administrador de TI", "Tecnologia da Informação");
    const fTec = await func("Cauã William", "234567891", "caua@nexora.example", "Técnico de suporte", "Tecnologia da Informação");
    const fGestor = await func("Rafael Melo", "345678912", "rafael@nexora.example", "Gerente de operações", "Gerência");
    const fFunc = await func("Beatriz Souza", "456789123", "beatriz@nexora.example", "Analista de RH", "Recursos Humanos");
    const fFunc2 = await func("Lucas Pereira", "567891234", "lucas@nexora.example", "Pesquisador", "Laboratórios");

    for (const [idF, login, perfil] of [
      [fAdmin, "admin", "ADMIN"], [fTec, "tecnico", "TECNICO"], [fGestor, "gestor", "GESTOR"], [fFunc, "funcionario", "FUNCIONARIO"], [fFunc2, "lucas", "FUNCIONARIO"],
    ] as const) {
      await tx.execute("INSERT INTO USUARIO_SISTEMA (id_funcionario, login, senha_hash, perfil, ativo, tentativas_falhas) VALUES (?, ?, ?, ?, 1, 0)", [idF, login, hash, perfil]);
    }

    const disp = async (nome: string, t: string, modelo: string, mac: string, andar: number, sala: string, d: string, vlan: number, ip?: string) => {
      const id = await ins(
        "INSERT INTO DISPOSITIVO_REDE (nome, id_tipo, modelo, mac, andar, sala, id_departamento, id_vlan, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ATIVO')",
        [nome, tipo[t], modelo, mac, andar, sala, dep[d], vlan],
      );
      if (ip) await tx.execute("INSERT INTO ENDERECO_IP (id_vlan, endereco, id_dispositivo) VALUES (?, ?, ?)", [vlan, ip, id]);
      return id;
    };
    await disp("RT-CORE", "Roteador", "Cisco ISR 4331", "00:1A:2B:00:00:01", 3, "Rack 1", "Tecnologia da Informação", 40, "192.168.40.2");
    await disp("SW-ANDAR1", "Switch", "Cisco Catalyst 2960", "00:1A:2B:00:01:01", 1, "Rack 1A", "Tecnologia da Informação", 10, "192.168.10.2");
    await disp("SW-ANDAR2", "Switch", "Cisco Catalyst 2960", "00:1A:2B:00:02:01", 2, "Rack 2A", "Tecnologia da Informação", 20, "192.168.20.2");
    await disp("SW-ANDAR3", "Switch", "Cisco Catalyst 2960", "00:1A:2B:00:03:01", 3, "Rack 3A", "Tecnologia da Informação", 30, "192.168.30.2");
    await disp("SW-ANDAR4", "Switch", "Cisco Catalyst 2960", "00:1A:2B:00:04:01", 4, "Rack 4A", "Tecnologia da Informação", 50, "192.168.50.2");
    const srvApp = await disp("SRV-APP01", "Servidor", "Dell PowerEdge R650", "00:1A:2B:00:40:10", 3, "Datacenter", "Tecnologia da Informação", 40, "192.168.40.10");
    const srvDns = await disp("SRV-DNS01", "Servidor", "Dell PowerEdge R350", "00:1A:2B:00:40:11", 3, "Datacenter", "Tecnologia da Informação", 40, "192.168.40.11");
    await disp("AP-VISITANTES", "Access Point", "Ubiquiti U6 Lite", "00:1A:2B:00:60:01", 1, "Recepção", "Recepção", 60, "192.168.60.2");
    const pcRh = await disp("PC-RH-01", "PC", "Dell OptiPlex 7010", "00:1A:2B:10:00:21", 1, "Sala 102", "Recursos Humanos", 10, "192.168.10.21");
    const impRh = await disp("IMP-RH-01", "Impressora", "HP LaserJet M428", "00:1A:2B:10:00:31", 1, "Sala 102", "Recursos Humanos", 10, "192.168.10.31");
    await disp("PC-LAB-01", "PC", "Lenovo ThinkCentre M70", "00:1A:2B:20:00:21", 2, "Lab 201", "Laboratórios", 20, "192.168.20.21");

    await tx.execute("INSERT INTO SERVIDOR (id_dispositivo, sistema_operacional, servico, ambiente) VALUES (?, ?, ?, ?)", [srvApp, "Ubuntu Server 24.04", "Nexora TI (aplicação e MySQL)", "PRODUCAO"]);
    await tx.execute("INSERT INTO SERVIDOR (id_dispositivo, sistema_operacional, servico, ambiente) VALUES (?, ?, ?, ?)", [srvDns, "Windows Server 2022", "DNS e DHCP", "PRODUCAO"]);

    const serv: Record<string, number> = {};
    for (const [nome, descricao, crit] of [
      ["E-mail corporativo", "Caixas de e-mail e calendário", "ALTA"],
      ["Wi-Fi", "Rede sem fio de funcionários e visitantes", "MEDIA"],
      ["Impressão", "Impressoras de rede dos andares", "BAIXA"],
      ["Sistema interno", "Nexora TI e sistemas de apoio", "ALTA"],
    ] as const) serv[nome] = await ins("INSERT INTO SERVICO_TI (nome, descricao, id_departamento, criticidade, ativo) VALUES (?, ?, ?, ?, 1)", [nome, descricao, dep["Tecnologia da Informação"], crit]);

    // Alguns chamados de exemplo para os relatórios
    const d = new Date();
    const dia = (n: number, h: number) => agora(new Date(d.getFullYear(), d.getMonth(), Math.max(1, d.getDate() - n), h, 0, 0));
    const c1 = await ins(
      "INSERT INTO CHAMADO (assunto, descricao, id_solicitante, id_tecnico, id_dispositivo, prioridade, status, data_abertura, data_resolucao, data_fechamento) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ["Impressora do RH não imprime", "A impressora da sala 102 mostra erro de papel atolado.", fFunc, fTec, impRh, "MEDIA", "FECHADO", dia(3, 9), dia(3, 11), dia(3, 12)],
    );
    await tx.execute("INSERT INTO CHAMADO_SERVICO (id_chamado, id_servico) VALUES (?, ?)", [c1, serv["Impressão"]]);
    await tx.execute(
      "INSERT INTO MANUTENCAO (id_dispositivo, id_tecnico, id_chamado, data_manutencao, descricao, custo, data_conclusao) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [impRh, fTec, c1, dia(3, 10).slice(0, 10), "Troca do rolo de tração", 85.5, dia(3, 11)],
    );
    await tx.execute(
      "INSERT INTO CHAMADO (assunto, descricao, id_solicitante, id_tecnico, id_dispositivo, prioridade, status, data_abertura, data_resolucao, data_fechamento) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ["Computador lento", "O PC demora vários minutos para abrir o sistema de RH.", fFunc, fTec, pcRh, "ALTA", "EM_ATENDIMENTO", dia(1, 14), null, null],
    );
    await tx.execute(
      "INSERT INTO CHAMADO (assunto, descricao, id_solicitante, id_tecnico, id_dispositivo, prioridade, status, data_abertura, data_resolucao, data_fechamento) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ["Sem acesso ao Wi-Fi no laboratório", "Notebook não conecta na rede sem fio do 2º andar.", fFunc2, null, null, null, "ABERTO", agora(), null, null],
    );
  });
  return true;
}

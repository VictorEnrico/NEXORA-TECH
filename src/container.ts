import { Database } from "./database/Database";
import { EventBus } from "./events/EventBus";
import { ChamadoRepository } from "./repositories/ChamadoRepository";
import { DepartamentoRepository } from "./repositories/DepartamentoRepository";
import { DispositivoRepository } from "./repositories/DispositivoRepository";
import { FuncionarioRepository } from "./repositories/FuncionarioRepository";
import { ManutencaoRepository } from "./repositories/ManutencaoRepository";
import { RelatorioRepository } from "./repositories/RelatorioRepository";
import { ServicoTIRepository } from "./repositories/ServicoTIRepository";
import { ServidorRepository } from "./repositories/ServidorRepository";
import { UsuarioRepository } from "./repositories/UsuarioRepository";
import { VlanRepository } from "./repositories/VlanRepository";
import { AuthService } from "./services/AuthService";
import { ChamadoService } from "./services/ChamadoService";
import { InventarioService } from "./services/InventarioService";
import { ManutencaoService } from "./services/ManutencaoService";
import { PessoasService } from "./services/PessoasService";
import { RedeService } from "./services/RedeService";
import { RelatorioService } from "./services/RelatorioService";
import { ServicoTIService } from "./services/ServicoTIService";
import { UsuarioService } from "./services/UsuarioService";

/** Monta repositórios, serviços e as reações aos eventos de domínio (seção 3.4). */
export function createContainer(db: Database, relogio: () => Date = () => new Date()) {
  const eventos = new EventBus();
  const repos = {
    departamentos: new DepartamentoRepository(db),
    funcionarios: new FuncionarioRepository(db),
    usuarios: new UsuarioRepository(db),
    dispositivos: new DispositivoRepository(db),
    servidores: new ServidorRepository(db),
    vlans: new VlanRepository(db),
    chamados: new ChamadoRepository(db),
    manutencoes: new ManutencaoRepository(db),
    servicos: new ServicoTIRepository(db),
    relatorios: new RelatorioRepository(db),
  };

  // Inventário reage à Manutenção
  eventos.on("ManutencaoRegistrada", async ({ id_dispositivo }, tx) => {
    await repos.dispositivos.atualizarStatus(id_dispositivo, "EM_MANUTENCAO", tx);
  });
  eventos.on("ManutencaoConcluida", async ({ id_dispositivo }, tx) => {
    const disp = await repos.dispositivos.buscar(id_dispositivo, tx);
    if (disp?.status === "EM_MANUTENCAO" && (await repos.manutencoes.contarAbertas(id_dispositivo, tx)) === 0) {
      await repos.dispositivos.atualizarStatus(id_dispositivo, "ATIVO", tx);
    }
  });
  // Acesso reage à Organização
  eventos.on("FuncionarioDesligado", async ({ id_funcionario }, tx) => {
    await repos.usuarios.desativarPorFuncionario(id_funcionario, tx);
  });
  // ChamadoAberto, ChamadoResolvido e IPAtribuido: os Relatórios e o Inventário leem direto
  // das tabelas (CHAMADO e ENDERECO_IP), então não há estado extra para atualizar.

  const services = {
    auth: new AuthService(repos.usuarios, relogio),
    pessoas: new PessoasService(db, repos.departamentos, repos.funcionarios, eventos),
    usuarios: new UsuarioService(repos.usuarios, repos.funcionarios),
    inventario: new InventarioService(db, repos.dispositivos, repos.servidores, repos.departamentos, repos.vlans, repos.manutencoes),
    rede: new RedeService(db, repos.vlans, repos.dispositivos, eventos),
    chamados: new ChamadoService(db, repos.chamados, repos.dispositivos, repos.funcionarios, repos.servicos, eventos, relogio),
    manutencoes: new ManutencaoService(db, repos.manutencoes, repos.dispositivos, repos.chamados, eventos, relogio),
    servicos: new ServicoTIService(repos.servicos, repos.departamentos),
    relatorios: new RelatorioService(repos.relatorios, relogio),
  };

  return { db, eventos, repos, services };
}

export type Container = ReturnType<typeof createContainer>;
export type Services = Container["services"];

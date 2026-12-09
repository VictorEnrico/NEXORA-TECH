import { Router } from "express";
import { Services } from "../container";
import { authController } from "../controllers/AuthController";
import { chamadoController } from "../controllers/ChamadoController";
import { inventarioController } from "../controllers/InventarioController";
import { manutencaoController } from "../controllers/ManutencaoController";
import { painelController } from "../controllers/PainelController";
import { pessoasController } from "../controllers/PessoasController";
import { redeController } from "../controllers/RedeController";
import { relatorioController } from "../controllers/RelatorioController";
import { servicoController } from "../controllers/ServicoController";
import { usuarioController } from "../controllers/UsuarioController";
import { exigir, exigirLogin } from "../middlewares/auth";

/** Rotas por módulo do documento de requisitos. A permissão de cada rota segue a matriz do RNF05. */
export function createRoutes(s: Services): Router {
  const r = Router();
  const auth = authController(s);
  const painel = painelController(s);
  const pessoas = pessoasController(s);
  const usuarios = usuarioController(s);
  const inventario = inventarioController(s);
  const rede = redeController(s);
  const chamados = chamadoController(s);
  const manutencoes = manutencaoController(s);
  const servicos = servicoController(s);
  const relatorios = relatorioController(s);

  // Acesso (RF01, RF03)
  r.get("/login", auth.formLogin);
  r.post("/login", auth.login);
  r.get("/cadastro", auth.formCadastro);
  r.post("/cadastro", auth.cadastrar);
  r.post("/logout", auth.logout);
  r.use(exigirLogin);
  r.get("/painel", painel.index);
  r.get("/conta/senha", auth.formSenha);
  r.post("/conta/senha", auth.alterarSenha);

  // Acesso — usuários (RF02)
  const adminUsuarios = exigir("usuarios:gerenciar");
  r.get("/usuarios", adminUsuarios, usuarios.index);
  r.get("/usuarios/novo", adminUsuarios, usuarios.novo);
  r.post("/usuarios", adminUsuarios, usuarios.criar);
  r.get("/usuarios/:id/editar", adminUsuarios, usuarios.editar);
  r.post("/usuarios/:id", adminUsuarios, usuarios.atualizar);

  // Pessoas (RF04, RF05)
  const adminPessoas = exigir("pessoas:gerenciar");
  r.get("/departamentos", adminPessoas, pessoas.departamentos);
  r.get("/departamentos/novo", adminPessoas, pessoas.novoDepartamento);
  r.post("/departamentos", adminPessoas, pessoas.criarDepartamento);
  r.get("/departamentos/:id/editar", adminPessoas, pessoas.editarDepartamento);
  r.post("/departamentos/:id", adminPessoas, pessoas.atualizarDepartamento);
  r.get("/funcionarios", adminPessoas, pessoas.funcionarios);
  r.get("/funcionarios/novo", adminPessoas, pessoas.novoFuncionario);
  r.post("/funcionarios", adminPessoas, pessoas.criarFuncionario);
  r.get("/funcionarios/:id/editar", adminPessoas, pessoas.editarFuncionario);
  r.post("/funcionarios/:id", adminPessoas, pessoas.atualizarFuncionario);
  r.post("/funcionarios/:id/desligar", adminPessoas, pessoas.desligarFuncionario);
  r.post("/funcionarios/:id/reativar", adminPessoas, pessoas.reativarFuncionario);

  // Inventário (RF06–RF09)
  const verInventario = exigir("inventario:ver");
  const gerenciarInventario = exigir("inventario:gerenciar");
  r.get("/dispositivos", verInventario, inventario.index);
  r.get("/dispositivos/novo", gerenciarInventario, inventario.novo);
  r.post("/dispositivos", gerenciarInventario, inventario.criar);
  r.get("/dispositivos/:id", verInventario, inventario.detalhe);
  r.get("/dispositivos/:id/editar", gerenciarInventario, inventario.editar);
  r.post("/dispositivos/:id", gerenciarInventario, inventario.atualizar);
  r.post("/dispositivos/:id/status", exigir("inventario:alterar-status"), inventario.alterarStatus);
  r.get("/servidores", verInventario, inventario.servidores);
  r.get("/servidores/novo", gerenciarInventario, inventario.novoServidor);
  r.post("/servidores", gerenciarInventario, inventario.criarServidor);
  r.get("/servidores/:id/editar", gerenciarInventario, inventario.editarServidor);
  r.post("/servidores/:id", gerenciarInventario, inventario.atualizarServidor);

  // Rede (RF10–RF12)
  const verRede = exigir("rede:ver");
  const gerenciarRede = exigir("rede:gerenciar");
  r.get("/vlans", verRede, rede.index);
  r.get("/vlans/nova", gerenciarRede, rede.novo);
  r.post("/vlans", gerenciarRede, rede.criar);
  r.get("/vlans/:id", verRede, rede.detalhe);
  r.get("/vlans/:id/editar", gerenciarRede, rede.editar);
  r.post("/vlans/:id", gerenciarRede, rede.atualizar);
  r.post("/vlans/:id/ips", gerenciarRede, rede.atribuirIp);
  r.post("/vlans/:id/ips/:idIp/liberar", gerenciarRede, rede.liberarIp);

  // Chamados (RF13–RF18)
  const atender = exigir("chamado:atender");
  r.get("/chamados", exigir("chamado:ver-proprios"), chamados.meus);
  r.get("/chamados/novo", exigir("chamado:abrir"), chamados.novo);
  r.post("/chamados", exigir("chamado:abrir"), chamados.abrir);
  r.get("/chamados/fila", atender, chamados.fila);
  r.get("/chamados/:id", chamados.detalhe); // o serviço garante o 403 para chamados de outra pessoa
  r.post("/chamados/:id/assumir", atender, chamados.assumir);
  r.post("/chamados/:id/prioridade", atender, chamados.prioridade);
  r.post("/chamados/:id/status", atender, chamados.status);
  r.post("/chamados/:id/servicos", atender, chamados.vincularServicos);
  r.post("/chamados/:id/servicos/:idServico/remover", atender, chamados.desvincularServico);

  // Manutenção (RF19, RF20 fica no detalhe do dispositivo)
  const registrarManutencao = exigir("manutencao:registrar");
  r.get("/manutencoes/nova", registrarManutencao, manutencoes.novo);
  r.post("/manutencoes", registrarManutencao, manutencoes.registrar);
  r.post("/manutencoes/:id/concluir", registrarManutencao, manutencoes.concluir);

  // Serviços (RF21)
  r.get("/servicos", exigir("servicos:ver"), servicos.index);
  r.get("/servicos/novo", exigir("servicos:gerenciar"), servicos.novo);
  r.post("/servicos", exigir("servicos:gerenciar"), servicos.criar);
  r.get("/servicos/:id/editar", exigir("servicos:gerenciar"), servicos.editar);
  r.post("/servicos/:id", exigir("servicos:gerenciar"), servicos.atualizar);

  // Relatórios (RF22)
  r.get("/relatorios", exigir("relatorios:ver"), relatorios.index);

  return r;
}

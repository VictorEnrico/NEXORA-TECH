import { Request, Response } from "express";
import { PRIORIDADES, ROTULO_PRIORIDADE, ROTULO_STATUS_CHAMADO, STATUS_CHAMADO, TRANSICOES } from "../models/Chamado";
import { pode } from "../models/Perfil";
import { Services } from "../container";
import { ChamadoService } from "../services/ChamadoService";
import { idValido } from "../services/util";
import { acao, body, formulario, query, querJson } from "./helpers";

/** RF13–RF18 */
export function chamadoController(s: Services) {
  const formNovo = async (req: Request, res: Response, valores: object, erros: Record<string, string> = {}, erro: string | null = null) =>
    res.render("chamados/novo", { titulo: "Abrir chamado", valores, erros, erro, dispositivos: await s.chamados.dispositivosParaChamado(req.session.usuario!) });

  return {
    /** RF17 */
    async meus(req: Request, res: Response) {
      const chamados = await s.chamados.meusChamados(req.session.usuario!);
      if (querJson(req)) return res.json(chamados);
      res.render("chamados/meus", { titulo: "Meus chamados", chamados });
    },
    async novo(req: Request, res: Response) {
      await formNovo(req, res, {});
    },
    /** RF13 + RF16 (RNF02: uma inserção e um redirect) */
    async abrir(req: Request, res: Response) {
      await formulario(
        req,
        res,
        async () => {
          const c = await s.chamados.abrir(req.session.usuario!, body(req));
          return { redirect: `/chamados/${c.id_chamado}`, mensagem: `Chamado #${c.id_chamado} aberto. A TI já pode vê-lo na fila.`, status: 201, dados: c };
        },
        (e) => formNovo(req, res, body(req), e.campos, e.message),
      );
    },
    async detalhe(req: Request, res: Response) {
      const u = req.session.usuario!;
      const chamado = await s.chamados.ver(u, idValido(req.params.id));
      const servicos = await s.chamados.servicosDoChamado(chamado.id_chamado);
      if (querJson(req)) return res.json({ ...chamado, servicos });
      const atende = pode(u.perfil, "chamado:atender");
      res.render("chamados/detalhe", {
        titulo: `Chamado #${chamado.id_chamado}`,
        chamado,
        servicos,
        atende,
        manutencoes: atende ? await s.manutencoes.doChamado(chamado.id_chamado) : [],
        catalogo: atende ? await s.servicos.listar(true) : [],
        tecnicos: atende ? await s.chamados.tecnicos() : [],
        prioridades: PRIORIDADES.map((p) => ({ valor: p, texto: ROTULO_PRIORIDADE[p] })),
        proximos: TRANSICOES[chamado.status].map((st) => ({ valor: st, texto: ROTULO_STATUS_CHAMADO[st] })),
      });
    },
    /** Fila de atendimento da TI */
    async fila(req: Request, res: Response) {
      const q = query(req);
      const filtro = ChamadoService.lerFiltroFila(q, req.session.usuario!);
      const chamados = await s.chamados.fila(filtro);
      if (querJson(req)) return res.json(chamados);
      res.render("chamados/fila", {
        titulo: "Fila de chamados",
        chamados,
        q,
        prioridades: PRIORIDADES.map((p) => ({ valor: p, texto: ROTULO_PRIORIDADE[p] })),
        statusLista: STATUS_CHAMADO.map((st) => ({ valor: st, texto: ROTULO_STATUS_CHAMADO[st] })),
      });
    },
    /** RF14 */
    async assumir(req: Request, res: Response) {
      const id = idValido(req.params.id);
      await acao(req, res, `/chamados/${id}`, async () => ({ mensagem: "Chamado assumido", dados: await s.chamados.assumir(req.session.usuario!, id, body(req)) }));
    },
    async prioridade(req: Request, res: Response) {
      const id = idValido(req.params.id);
      await acao(req, res, `/chamados/${id}`, async () => ({ mensagem: "Prioridade definida", dados: await s.chamados.definirPrioridade(id, body(req).prioridade) }));
    },
    /** RF15 */
    async status(req: Request, res: Response) {
      const id = idValido(req.params.id);
      await acao(req, res, `/chamados/${id}`, async () => {
        const c = await s.chamados.mudarStatus(id, body(req).status);
        return { mensagem: `Status alterado para "${ROTULO_STATUS_CHAMADO[c.status]}"`, dados: c };
      });
    },
    /** RF18 */
    async vincularServicos(req: Request, res: Response) {
      const id = idValido(req.params.id);
      await acao(req, res, `/chamados/${id}`, async () => {
        await s.chamados.vincularServicos(id, body(req).id_servico);
        return { mensagem: "Serviço vinculado ao chamado", dados: await s.chamados.servicosDoChamado(id) };
      });
    },
    async desvincularServico(req: Request, res: Response) {
      const id = idValido(req.params.id);
      await acao(req, res, `/chamados/${id}`, async () => {
        await s.chamados.desvincularServico(id, idValido(req.params.idServico));
        return { mensagem: "Serviço removido do chamado" };
      });
    },
  };
}

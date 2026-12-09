import { Request, Response } from "express";
import { AMBIENTES, ROTULO_AMBIENTE } from "../models/Servidor";
import { Services } from "../container";
import { InventarioService } from "../services/InventarioService";
import { idValido } from "../services/util";
import { acao, body, formulario, query, querJson } from "./helpers";

/** RF06–RF09 e o histórico de manutenções do RF20. */
export function inventarioController(s: Services) {
  const opcoes = async () => ({
    tipos: await s.inventario.listarTipos(),
    departamentos: await s.pessoas.listarDepartamentos(),
    vlans: await s.rede.listar(),
  });

  const formDispositivo = async (res: Response, valores: object, erros: Record<string, string> = {}, erro: string | null = null) =>
    res.render("dispositivos/form", {
      titulo: "id_dispositivo" in valores ? "Editar dispositivo" : "Novo dispositivo",
      valores,
      erros,
      erro,
      ...(await opcoes()),
    });

  const formServidor = async (res: Response, valores: Record<string, unknown>, erros: Record<string, string> = {}, erro: string | null = null) => {
    const dispositivos = await s.inventario.dispositivosParaServidor();
    if (valores.id_dispositivo && valores.dispositivo && !dispositivos.some((d) => d.id_dispositivo === Number(valores.id_dispositivo))) {
      dispositivos.unshift({ id_dispositivo: Number(valores.id_dispositivo), nome: String(valores.dispositivo), sala: null, tipo: "" });
    }
    res.render("servidores/form", {
      titulo: "id_servidor" in valores ? "Editar servidor" : "Novo servidor",
      valores,
      erros,
      erro,
      dispositivos,
      ambientes: AMBIENTES.map((a) => ({ valor: a, texto: ROTULO_AMBIENTE[a] })),
    });
  };

  return {
    /** RF07 */
    async index(req: Request, res: Response) {
      const q = query(req);
      const filtro = InventarioService.lerFiltro(q);
      const pagina = Math.max(1, Number(q.pagina) || 1);
      const resultado = await s.inventario.filtrar(filtro, pagina);
      if (querJson(req)) return res.json(resultado);
      res.render("dispositivos/index", { titulo: "Inventário de dispositivos", filtro, pagina, ...resultado, ...(await opcoes()) });
    },
    async novo(_req: Request, res: Response) {
      await formDispositivo(res, {});
    },
    async criar(req: Request, res: Response) {
      await formulario(
        req,
        res,
        async () => {
          const d = await s.inventario.criar(body(req));
          return { redirect: `/dispositivos/${d.id_dispositivo}`, mensagem: `Dispositivo ${d.nome} cadastrado`, status: 201, dados: d };
        },
        (e) => formDispositivo(res, body(req), e.campos, e.message),
      );
    },
    async detalhe(req: Request, res: Response) {
      const id = idValido(req.params.id);
      const dispositivo = await s.inventario.buscar(id);
      const [manutencoes, ips, servidor] = await Promise.all([
        s.manutencoes.historico(id),
        s.rede.listarIpsDoDispositivo(id),
        s.inventario.listarServidores().then((l) => l.find((x) => x.id_dispositivo === id)),
      ]);
      if (querJson(req)) return res.json({ ...dispositivo, ips, manutencoes, servidor });
      res.render("dispositivos/detalhe", { titulo: dispositivo.nome, dispositivo, manutencoes, ips, servidor });
    },
    async editar(req: Request, res: Response) {
      await formDispositivo(res, await s.inventario.buscar(idValido(req.params.id)));
    },
    async atualizar(req: Request, res: Response) {
      const id = idValido(req.params.id);
      await formulario(
        req,
        res,
        async () => {
          await s.inventario.atualizar(id, body(req));
          return { redirect: `/dispositivos/${id}`, mensagem: "Dispositivo atualizado" };
        },
        (e) => formDispositivo(res, { ...body(req), id_dispositivo: id }, e.campos, e.message),
      );
    },
    /** RF08 */
    async alterarStatus(req: Request, res: Response) {
      const id = idValido(req.params.id);
      await acao(req, res, `/dispositivos/${id}`, async () => {
        await s.inventario.alterarStatus(id, body(req).status);
        return { mensagem: "Status do dispositivo atualizado", dados: await s.inventario.buscar(id) };
      });
    },

    // ---- Servidores (RF09)
    async servidores(req: Request, res: Response) {
      const servidores = await s.inventario.listarServidores();
      if (querJson(req)) return res.json(servidores);
      res.render("servidores/index", { titulo: "Servidores", servidores });
    },
    async novoServidor(req: Request, res: Response) {
      await formServidor(res, { id_dispositivo: req.query.id_dispositivo });
    },
    async criarServidor(req: Request, res: Response) {
      await formulario(
        req,
        res,
        async () => {
          const sv = await s.inventario.criarServidor(body(req));
          return { redirect: "/servidores", mensagem: "Servidor cadastrado", status: 201, dados: sv };
        },
        (e) => formServidor(res, body(req), e.campos, e.message),
      );
    },
    async editarServidor(req: Request, res: Response) {
      await formServidor(res, { ...(await s.inventario.buscarServidor(idValido(req.params.id))) });
    },
    async atualizarServidor(req: Request, res: Response) {
      const id = idValido(req.params.id);
      await formulario(
        req,
        res,
        async () => {
          await s.inventario.atualizarServidor(id, body(req));
          return { redirect: "/servidores", mensagem: "Servidor atualizado" };
        },
        (e) => formServidor(res, { ...body(req), id_servidor: id }, e.campos, e.message),
      );
    },
  };
}

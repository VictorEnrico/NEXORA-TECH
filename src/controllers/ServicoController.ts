import { Request, Response } from "express";
import { CRITICIDADES, ROTULO_CRITICIDADE } from "../models/ServicoTI";
import { Services } from "../container";
import { idValido } from "../services/util";
import { body, formulario, querJson } from "./helpers";

/** RF21 */
export function servicoController(s: Services) {
  const form = async (res: Response, valores: object, erros: Record<string, string> = {}, erro: string | null = null) =>
    res.render("servicos/form", {
      titulo: "id_servico" in valores ? "Editar serviço" : "Novo serviço",
      valores,
      erros,
      erro,
      departamentos: await s.pessoas.listarDepartamentos(),
      criticidades: CRITICIDADES.map((c) => ({ valor: c, texto: ROTULO_CRITICIDADE[c] })),
    });

  return {
    async index(req: Request, res: Response) {
      const servicos = await s.servicos.listar();
      if (querJson(req)) return res.json(servicos);
      res.render("servicos/index", { titulo: "Catálogo de serviços de TI", servicos });
    },
    async novo(_req: Request, res: Response) {
      await form(res, {});
    },
    async criar(req: Request, res: Response) {
      await formulario(
        req,
        res,
        async () => {
          const sv = await s.servicos.criar(body(req));
          return { redirect: "/servicos", mensagem: `Serviço ${sv.nome} cadastrado`, status: 201, dados: sv };
        },
        (e) => form(res, body(req), e.campos, e.message),
      );
    },
    async editar(req: Request, res: Response) {
      await form(res, await s.servicos.buscar(idValido(req.params.id)));
    },
    async atualizar(req: Request, res: Response) {
      const id = idValido(req.params.id);
      await formulario(
        req,
        res,
        async () => {
          await s.servicos.atualizar(id, body(req));
          return { redirect: "/servicos", mensagem: "Serviço atualizado" };
        },
        (e) => form(res, { ...body(req), id_servico: id }, e.campos, e.message),
      );
    },
  };
}

import { Request, Response } from "express";
import { Services } from "../container";
import { idValido } from "../services/util";
import { hoje } from "../utils/datas";
import { acao, body, formulario } from "./helpers";

/** RF19 e conclusão de manutenção. */
export function manutencaoController(s: Services) {
  const form = async (res: Response, valores: Record<string, unknown>, erros: Record<string, string> = {}, erro: string | null = null) => {
    const dispositivo = valores.id_dispositivo ? await s.inventario.buscar(idValido(valores.id_dispositivo)) : null;
    const { itens } = dispositivo ? { itens: [] } : await s.inventario.filtrar({}, 1);
    res.render("manutencoes/form", { titulo: "Registrar manutenção", valores, erros, erro, dispositivo, dispositivos: itens });
  };

  return {
    async novo(req: Request, res: Response) {
      await form(res, { id_dispositivo: req.query.id_dispositivo, id_chamado: req.query.id_chamado, data_manutencao: hoje() });
    },
    async registrar(req: Request, res: Response) {
      await formulario(
        req,
        res,
        async () => {
          const m = await s.manutencoes.registrar(req.session.usuario!, body(req));
          const volta = m.id_chamado ? `/chamados/${m.id_chamado}` : `/dispositivos/${m.id_dispositivo}`;
          return { redirect: volta, mensagem: "Manutenção registrada; o dispositivo está em manutenção", status: 201, dados: m };
        },
        (e) => form(res, body(req), e.campos, e.message),
      );
    },
    async concluir(req: Request, res: Response) {
      const id = idValido(req.params.id);
      const volta = typeof req.body?.volta === "string" && req.body.volta.startsWith("/") && !req.body.volta.startsWith("//") ? req.body.volta : "/painel";
      await acao(req, res, volta, async () => {
        await s.manutencoes.concluir(id);
        return { mensagem: "Manutenção concluída" };
      });
    },
  };
}

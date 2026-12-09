import { Request, Response } from "express";
import { PRIORIDADES, ROTULO_PRIORIDADE } from "../models/Chamado";
import { DomainError } from "../models/errors";
import { Services } from "../container";
import { query, querJson } from "./helpers";

/** RF22 */
export function relatorioController(s: Services) {
  return {
    async index(req: Request, res: Response) {
      const q = query(req);
      const departamentos = await s.pessoas.listarDepartamentos();
      const prioridades = PRIORIDADES.map((p) => ({ valor: p, texto: ROTULO_PRIORIDADE[p] }));
      try {
        const relatorio = await s.relatorios.gerar(s.relatorios.lerFiltro(q));
        if (querJson(req)) return res.json(relatorio);
        res.render("relatorios/index", { titulo: "Relatórios gerenciais", relatorio, departamentos, prioridades, q, erros: {}, erro: null });
      } catch (e) {
        if (!(e instanceof DomainError)) throw e;
        res.status(e.status);
        if (querJson(req)) return res.json({ erro: e.message, campos: e.campos });
        res.render("relatorios/index", { titulo: "Relatórios gerenciais", relatorio: null, departamentos, prioridades, q, erros: e.campos, erro: e.message });
      }
    },
  };
}

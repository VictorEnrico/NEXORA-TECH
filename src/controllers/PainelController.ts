import { Request, Response } from "express";
import { pode } from "../models/Perfil";
import { Services } from "../container";

/** Tela inicial de cada perfil: atalhos e números do que interessa a ele. */
export function painelController(s: Services) {
  return {
    async index(req: Request, res: Response) {
      const u = req.session.usuario!;
      const meus = await s.chamados.contarPorStatus(u.id_funcionario);
      const fila = pode(u.perfil, "chamado:atender") ? await s.chamados.contarPorStatus() : [];
      const manutencoesAbertas = pode(u.perfil, "manutencao:registrar") ? await s.manutencoes.abertas() : [];
      const ultimos = (await s.chamados.meusChamados(u)).slice(0, 5);
      res.render("painel", { titulo: "Painel", meus, fila, manutencoesAbertas, ultimos });
    },
  };
}

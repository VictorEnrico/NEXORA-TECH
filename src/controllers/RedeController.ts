import { Request, Response } from "express";
import { Services } from "../container";
import { idValido } from "../services/util";
import { acao, body, formulario, querJson } from "./helpers";

/** RF10–RF12 */
export function redeController(s: Services) {
  const formVlan = (res: Response, valores: object, edicao: boolean, erros: Record<string, string> = {}, erro: string | null = null) =>
    res.render("vlans/form", { titulo: edicao ? "Editar VLAN" : "Nova VLAN", valores, erros, erro, edicao });

  const detalhe = async (req: Request, res: Response, id: number, extra: { erros?: Record<string, string>; erro?: string | null; valores?: object } = {}) => {
    const vlan = await s.rede.buscar(id);
    const [ips, dispositivos] = await Promise.all([s.rede.listarIps(id), s.rede.dispositivosDaVlan(id)]);
    if (querJson(req)) return res.json({ ...vlan, ips });
    res.render("vlans/detalhe", { titulo: `VLAN ${vlan.id_vlan} — ${vlan.nome}`, vlan, ips, dispositivos, erros: {}, erro: null, valores: {}, ...extra });
  };

  return {
    async index(req: Request, res: Response) {
      const vlans = await s.rede.listar();
      if (querJson(req)) return res.json(vlans);
      res.render("vlans/index", { titulo: "VLANs", vlans });
    },
    novo(_req: Request, res: Response) {
      formVlan(res, {}, false);
    },
    async criar(req: Request, res: Response) {
      await formulario(
        req,
        res,
        async () => {
          const v = await s.rede.criar(body(req));
          return { redirect: `/vlans/${v.id_vlan}`, mensagem: `VLAN ${v.id_vlan} cadastrada`, status: 201, dados: v };
        },
        (e) => formVlan(res, body(req), false, e.campos, e.message),
      );
    },
    async detalhe(req: Request, res: Response) {
      await detalhe(req, res, idValido(req.params.id));
    },
    async editar(req: Request, res: Response) {
      formVlan(res, await s.rede.buscar(idValido(req.params.id)), true);
    },
    async atualizar(req: Request, res: Response) {
      const id = idValido(req.params.id);
      await formulario(
        req,
        res,
        async () => {
          await s.rede.atualizar(id, body(req));
          return { redirect: `/vlans/${id}`, mensagem: "VLAN atualizada" };
        },
        (e) => formVlan(res, { ...body(req), id_vlan: id }, true, e.campos, e.message),
      );
    },
    /** RF11 + RF12: fora da sub-rede → 422; em uso → 409 */
    async atribuirIp(req: Request, res: Response) {
      const id = idValido(req.params.id);
      await formulario(
        req,
        res,
        async () => {
          const ip = await s.rede.atribuirIp(id, body(req));
          return { redirect: `/vlans/${id}`, mensagem: `IP ${ip.endereco} atribuído`, status: 201, dados: ip };
        },
        (e) => detalhe(req, res, id, { erros: e.campos, erro: e.message, valores: body(req) }),
      );
    },
    async liberarIp(req: Request, res: Response) {
      const id = idValido(req.params.id);
      const idIp = idValido(req.params.idIp);
      await acao(req, res, `/vlans/${id}`, async () => {
        const ip = await s.rede.liberarIp(id, idIp);
        return { mensagem: `IP ${ip.endereco} liberado` };
      });
    },
  };
}

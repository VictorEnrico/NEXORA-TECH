import { Request, Response } from "express";
import { PERFIS, ROTULO_PERFIL } from "../models/Perfil";
import { Services } from "../container";
import { idValido } from "../services/util";
import { body, formulario } from "./helpers";

/** RF02 */
export function usuarioController(s: Services) {
  const perfis = PERFIS.map((p) => ({ valor: p, texto: ROTULO_PERFIL[p] }));

  const formNovo = async (res: Response, valores: object, erros: Record<string, string> = {}, erro: string | null = null) =>
    res.render("usuarios/form", { titulo: "Novo usuário", valores, erros, erro, perfis, funcionarios: await s.usuarios.funcionariosSemUsuario(), edicao: false });

  const formEdicao = (res: Response, valores: object, erros: Record<string, string> = {}, erro: string | null = null) =>
    res.render("usuarios/form", { titulo: "Editar usuário", valores, erros, erro, perfis, funcionarios: [], edicao: true });

  return {
    async index(_req: Request, res: Response) {
      res.render("usuarios/index", { titulo: "Usuários", usuarios: await s.usuarios.listar() });
    },
    async novo(req: Request, res: Response) {
      await formNovo(res, { id_funcionario: req.query.id_funcionario });
    },
    async criar(req: Request, res: Response) {
      await formulario(
        req,
        res,
        async () => {
          const u = await s.usuarios.criar(body(req));
          return { redirect: "/usuarios", mensagem: `Usuário ${u.login} criado`, status: 201, dados: u };
        },
        (e) => formNovo(res, { ...body(req), senha: "" }, e.campos, e.message),
      );
    },
    async editar(req: Request, res: Response) {
      formEdicao(res, await s.usuarios.buscar(idValido(req.params.id)));
    },
    async atualizar(req: Request, res: Response) {
      const id = idValido(req.params.id);
      await formulario(
        req,
        res,
        async () => {
          await s.usuarios.atualizar(id, body(req), req.session.usuario!.id_usuario);
          return { redirect: "/usuarios", mensagem: "Usuário atualizado" };
        },
        async (e) => formEdicao(res, { ...(await s.usuarios.buscar(id)), ...body(req), nova_senha: "" }, e.campos, e.message),
      );
    },
  };
}

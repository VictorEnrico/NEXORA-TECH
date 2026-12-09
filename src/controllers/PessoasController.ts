import { Request, Response } from "express";
import { Services } from "../container";
import { idValido } from "../services/util";
import { acao, body, formulario, query } from "./helpers";

/** RF04 (departamentos) e RF05 (funcionários). */
export function pessoasController(s: Services) {
  const formDepartamento = (res: Response, valores: object, erros: Record<string, string> = {}, erro: string | null = null) =>
    res.render("departamentos/form", { titulo: "id_departamento" in valores ? "Editar departamento" : "Novo departamento", valores, erros, erro });

  const formFuncionario = async (res: Response, valores: object, erros: Record<string, string> = {}, erro: string | null = null) =>
    res.render("funcionarios/form", {
      titulo: "id_funcionario" in valores ? "Editar funcionário" : "Novo funcionário",
      valores,
      erros,
      erro,
      departamentos: await s.pessoas.listarDepartamentos(),
    });

  return {
    async departamentos(req: Request, res: Response) {
      const departamentos = await s.pessoas.listarDepartamentos();
      if (req.accepts(["html", "json"]) === "json") return res.json(departamentos);
      res.render("departamentos/index", { titulo: "Departamentos", departamentos });
    },
    novoDepartamento(_req: Request, res: Response) {
      formDepartamento(res, {});
    },
    async criarDepartamento(req: Request, res: Response) {
      await formulario(
        req,
        res,
        async () => {
          const d = await s.pessoas.criarDepartamento(body(req));
          return { redirect: "/departamentos", mensagem: `Departamento ${d.nome} cadastrado`, status: 201, dados: d };
        },
        (e) => formDepartamento(res, body(req), e.campos, e.message),
      );
    },
    async editarDepartamento(req: Request, res: Response) {
      formDepartamento(res, await s.pessoas.buscarDepartamento(idValido(req.params.id)));
    },
    async atualizarDepartamento(req: Request, res: Response) {
      const id = idValido(req.params.id);
      await formulario(
        req,
        res,
        async () => {
          const d = await s.pessoas.atualizarDepartamento(id, body(req));
          return { redirect: "/departamentos", mensagem: "Departamento atualizado", dados: d };
        },
        (e) => formDepartamento(res, { ...body(req), id_departamento: id }, e.campos, e.message),
      );
    },

    async funcionarios(req: Request, res: Response) {
      const q = query(req);
      const filtro = { busca: typeof q.busca === "string" ? q.busca.trim() : undefined, id_departamento: Number(q.id_departamento) || undefined };
      const funcionarios = await s.pessoas.listarFuncionarios(filtro);
      if (req.accepts(["html", "json"]) === "json") return res.json(funcionarios);
      res.render("funcionarios/index", { titulo: "Funcionários", funcionarios, filtro, departamentos: await s.pessoas.listarDepartamentos() });
    },
    async novoFuncionario(_req: Request, res: Response) {
      await formFuncionario(res, {});
    },
    async criarFuncionario(req: Request, res: Response) {
      await formulario(
        req,
        res,
        async () => {
          const f = await s.pessoas.criarFuncionario(body(req));
          return { redirect: "/funcionarios", mensagem: `Funcionário ${f.nome} cadastrado`, status: 201, dados: f };
        },
        (e) => formFuncionario(res, body(req), e.campos, e.message),
      );
    },
    async editarFuncionario(req: Request, res: Response) {
      await formFuncionario(res, await s.pessoas.buscarFuncionario(idValido(req.params.id)));
    },
    async atualizarFuncionario(req: Request, res: Response) {
      const id = idValido(req.params.id);
      await formulario(
        req,
        res,
        async () => {
          const f = await s.pessoas.atualizarFuncionario(id, body(req));
          return { redirect: "/funcionarios", mensagem: "Funcionário atualizado", dados: f };
        },
        (e) => formFuncionario(res, { ...body(req), id_funcionario: id }, e.campos, e.message),
      );
    },
    async desligarFuncionario(req: Request, res: Response) {
      const id = idValido(req.params.id);
      await acao(req, res, "/funcionarios", async () => {
        await s.pessoas.desligarFuncionario(id);
        return { mensagem: "Funcionário desligado e usuário desativado" };
      });
    },
    async reativarFuncionario(req: Request, res: Response) {
      const id = idValido(req.params.id);
      await acao(req, res, "/funcionarios", async () => {
        await s.pessoas.reativarFuncionario(id);
        return { mensagem: "Funcionário reativado. Reative o usuário dele em Usuários, se for o caso." };
      });
    },
  };
}

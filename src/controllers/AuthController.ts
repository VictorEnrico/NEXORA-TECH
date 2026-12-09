import { Request, Response } from "express";
import { DomainError } from "../models/errors";
import { Services } from "../container";
import { body, flash, formulario, querJson } from "./helpers";

/** Só aceita destinos internos depois do login (evita redirecionamento aberto). */
function destinoSeguro(volta: unknown): string {
  return typeof volta === "string" && /^\/(?!\/)[\w\-/?=&%.]*$/.test(volta) ? volta : "/painel";
}

export function authController(s: Services) {
  return {
    formLogin(req: Request, res: Response) {
      if (req.session.usuario) return res.redirect(303, "/painel");
      res.render("auth/login", { titulo: "Entrar", valores: { volta: req.query.volta ?? "" }, erros: {}, erro: null });
    },

    /** RF01 */
    async login(req: Request, res: Response) {
      const b = body(req);
      try {
        const usuario = await s.auth.login(b.login, b.senha);
        await new Promise<void>((ok, falha) => req.session.regenerate((e) => (e ? falha(e) : ok())));
        req.session.usuario = usuario;
        if (querJson(req)) return res.json({ usuario });
        res.redirect(303, destinoSeguro(b.volta));
      } catch (e) {
        if (!(e instanceof DomainError)) throw e;
        res.status(e.status);
        if (querJson(req)) return res.json({ erro: e.message, campos: e.campos });
        res.render("auth/login", { titulo: "Entrar", valores: { login: b.login, volta: b.volta }, erros: e.campos, erro: e.message });
      }
    },

    formCadastro(req: Request, res: Response) {
      if (req.session.usuario) return res.redirect(303, "/painel");
      res.render("auth/cadastro", { titulo: "Criar acesso", valores: {}, erros: {}, erro: null });
    },

    /** Primeiro acesso do funcionário já cadastrado pela TI */
    async cadastrar(req: Request, res: Response) {
      const b = body(req);
      try {
        const u = await s.usuarios.primeiroAcesso(b);
        if (querJson(req)) return res.status(201).json(u);
        flash(req, `Acesso criado! Entre com o login ${u.login}.`);
        res.redirect(303, "/login");
      } catch (e) {
        if (!(e instanceof DomainError)) throw e;
        res.status(e.status);
        if (querJson(req)) return res.json({ erro: e.message, campos: e.campos });
        res.render("auth/cadastro", { titulo: "Criar acesso", valores: { cpf: b.cpf, email: b.email, login: b.login }, erros: e.campos, erro: e.message });
      }
    },

    logout(req: Request, res: Response) {
      req.session.destroy(() => {
        res.clearCookie("nexora.sid");
        if (querJson(req)) return res.status(204).end();
        res.redirect(303, "/login");
      });
    },

    formSenha(_req: Request, res: Response) {
      res.render("conta/senha", { titulo: "Alterar senha", erros: {}, erro: null });
    },

    /** RF03 */
    async alterarSenha(req: Request, res: Response) {
      await formulario(
        req,
        res,
        async () => {
          await s.auth.alterarSenha(req.session.usuario!.id_usuario, body(req));
          return { redirect: "/painel", mensagem: "Senha alterada com sucesso" };
        },
        (e) => res.render("conta/senha", { titulo: "Alterar senha", erros: e.campos, erro: e.message }),
      );
    },

  };
}

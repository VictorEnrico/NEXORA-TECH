import "express-session";
import { UsuarioLogado } from "../models/Usuario";

declare module "express-session" {
  interface SessionData {
    usuario?: UsuarioLogado;
    csrf?: string;
    flash?: { tipo: "sucesso" | "erro"; texto: string };
  }
}

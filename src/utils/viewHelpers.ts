import { ROTULO_PRIORIDADE, ROTULO_STATUS_CHAMADO } from "../models/Chamado";
import { Cpf } from "../models/Cpf";
import { ANDARES } from "../models/Departamento";
import { ROTULO_STATUS_DISPOSITIVO } from "../models/Dispositivo";
import { formatarDinheiro } from "../models/Manutencao";
import { ROTULO_PERFIL } from "../models/Perfil";
import { ROTULO_AMBIENTE } from "../models/Servidor";
import { ROTULO_CRITICIDADE } from "../models/ServicoTI";
import { formatarData } from "./datas";
import { icone } from "./icones";

export function esc(v: unknown): string {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

interface Opcao {
  valor: string | number;
  texto: string;
}

interface CampoOpts {
  nome: string;
  rotulo: string;
  tipo?: string;
  valor?: unknown;
  erros?: Record<string, string>;
  obrigatorio?: boolean;
  opcoes?: Opcao[];
  vazio?: string;
  ajuda?: string;
  attrs?: string;
}

/**
 * Campo de formulário acessível (RNF08): todo campo tem <label>, o erro fica ligado
 * por aria-describedby e o campo inválido é marcado com aria-invalid.
 */
export function campo(o: CampoOpts): string {
  const id = `f-${o.nome}`;
  const erro = o.erros?.[o.nome];
  const descr = [o.ajuda ? `${id}-ajuda` : "", erro ? `${id}-erro` : ""].filter(Boolean).join(" ");
  const comuns = `id="${id}" name="${esc(o.nome)}"${o.obrigatorio ? " required" : ""}${erro ? ' aria-invalid="true"' : ""}${descr ? ` aria-describedby="${descr}"` : ""} ${o.attrs ?? ""}`;
  let controle: string;
  if (o.opcoes) {
    const vazio = o.vazio !== undefined ? `<option value="">${esc(o.vazio)}</option>` : "";
    const ops = o.opcoes.map((op) => `<option value="${esc(op.valor)}"${String(op.valor) === String(o.valor ?? "") ? " selected" : ""}>${esc(op.texto)}</option>`).join("");
    controle = `<select ${comuns}>${vazio}${ops}</select>`;
  } else if (o.tipo === "textarea") {
    controle = `<textarea ${comuns} rows="5">${esc(o.valor)}</textarea>`;
  } else {
    controle = `<input type="${o.tipo ?? "text"}" ${comuns} value="${o.tipo === "password" ? "" : esc(o.valor)}">`;
  }
  return `<div class="campo${erro ? " campo-invalido" : ""}">
  <label for="${id}">${esc(o.rotulo)}${o.obrigatorio ? ' <span class="obrigatorio" aria-hidden="true">*</span>' : ""}</label>
  ${controle}
  ${o.ajuda ? `<p class="ajuda" id="${id}-ajuda">${esc(o.ajuda)}</p>` : ""}
  ${erro ? `<p class="erro-campo" id="${id}-erro">${esc(erro)}</p>` : ""}
</div>`;
}

export function opcoes<T>(lista: T[], valor: keyof T, texto: keyof T | ((x: T) => string)): Opcao[] {
  return lista.map((x) => ({ valor: x[valor] as unknown as string, texto: typeof texto === "function" ? texto(x) : String(x[texto]) }));
}

export function selo(classe: string, texto: string): string {
  return `<span class="selo selo-${esc(classe.toLowerCase())}">${esc(texto)}</span>`;
}

export const viewHelpers = {
  esc,
  icone,
  iniciais: (nome: string) => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase(),
  campo,
  opcoes,
  selo,
  formatarData,
  formatarDinheiro,
  formatarCpf: Cpf.formatar,
  ANDARES,
  ROTULO_PERFIL,
  ROTULO_PRIORIDADE,
  ROTULO_STATUS_CHAMADO,
  ROTULO_STATUS_DISPOSITIVO,
  ROTULO_AMBIENTE,
  ROTULO_CRITICIDADE,
  andares: Object.entries(ANDARES).map(([valor, texto]) => ({ valor, texto })),
  horas: (h: number | null) => (h === null ? "—" : h < 1 ? `${Math.round(h * 60)} min` : `${h.toFixed(1).replace(".", ",")} h`),
};

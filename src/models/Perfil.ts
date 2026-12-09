/**
 * Perfis (campo perfil de USUARIO_SISTEMA) e a matriz de permissões do RNF05.
 * Todas as checagens de acesso do sistema passam por `pode`.
 */
export const PERFIS = ["FUNCIONARIO", "TECNICO", "ADMIN", "GESTOR"] as const;
export type Perfil = (typeof PERFIS)[number];

export const ROTULO_PERFIL: Record<Perfil, string> = {
  FUNCIONARIO: "Funcionário",
  TECNICO: "Técnico de TI",
  ADMIN: "Administrador de TI",
  GESTOR: "Gestor",
};

const TODOS: Perfil[] = [...PERFIS];
const TI: Perfil[] = ["TECNICO", "ADMIN"];

export const PERMISSOES = {
  "chamado:abrir": TODOS, // RF13
  "chamado:ver-proprios": TODOS, // RF17
  "chamado:atender": TI, // RF14, RF15, RF18 e ver chamados de outras pessoas
  "inventario:ver": TI, // RF07, RF20
  "inventario:alterar-status": TI, // RF08
  "inventario:gerenciar": ["ADMIN"], // RF06, RF09
  "rede:ver": TI,
  "rede:gerenciar": ["ADMIN"], // RF10, RF11
  "manutencao:registrar": TI, // RF19
  "pessoas:gerenciar": ["ADMIN"], // RF04, RF05
  "usuarios:gerenciar": ["ADMIN"], // RF02
  "servicos:ver": TI,
  "servicos:gerenciar": ["ADMIN"], // RF21
  "relatorios:ver": ["GESTOR", "ADMIN"], // RF22
} satisfies Record<string, Perfil[]>;

export type Permissao = keyof typeof PERMISSOES;

export function pode(perfil: Perfil | undefined | null, permissao: Permissao): boolean {
  return !!perfil && (PERMISSOES[permissao] as Perfil[]).includes(perfil);
}

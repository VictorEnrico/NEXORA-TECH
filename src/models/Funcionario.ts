import { Cpf } from "./Cpf";
import { Email } from "./Email";
import { Validador } from "./errors";

export interface Funcionario {
  id_funcionario: number;
  nome: string;
  cpf: string;
  email: string;
  cargo: string | null;
  id_departamento: number;
  ativo: number;
}

export type DadosFuncionario = Omit<Funcionario, "id_funcionario" | "ativo">;

/** RF05: CPF válido e e-mail válido; a unicidade é garantida no serviço e pelo UNIQUE do banco. */
export function validarFuncionario(entrada: Record<string, unknown>): DadosFuncionario {
  const v = new Validador();
  const nome = v.texto("nome", entrada.nome, "Nome", { min: 3, max: 120 });
  const cpf = v.tentar("cpf", () => Cpf.criar(String(entrada.cpf ?? "")).valor);
  const email = v.tentar("email", () => Email.criar(String(entrada.email ?? "")).valor);
  const cargo = v.texto("cargo", entrada.cargo, "Cargo", { max: 80, opcional: true });
  const id_departamento = v.inteiro("id_departamento", entrada.id_departamento, "Departamento", { min: 1 });
  v.verificar();
  return { nome: nome!, cpf: cpf!, email: email!, cargo, id_departamento: id_departamento! };
}

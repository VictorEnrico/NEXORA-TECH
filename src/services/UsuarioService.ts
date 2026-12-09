import { BusinessRuleError, ConflictError, ValidationError } from "../models/errors";
import { validarSenha, validarUsuario } from "../models/Usuario";
import { FuncionarioRepository } from "../repositories/FuncionarioRepository";
import { UsuarioRepository } from "../repositories/UsuarioRepository";
import { AuthService } from "./AuthService";
import { comConflito, existe } from "./util";

/** RF02: o administrador cria, edita e desativa usuários e define o perfil. */
export class UsuarioService {
  constructor(private usuarios: UsuarioRepository, private funcionarios: FuncionarioRepository) {}

  listar() {
    return this.usuarios.listar();
  }

  async buscar(id: number) {
    return existe(await this.usuarios.buscar(id), "Usuário");
  }

  funcionariosSemUsuario() {
    return this.funcionarios.listarSemUsuario();
  }

  async criar(entrada: Record<string, unknown>) {
    const dados = validarUsuario(entrada);
    const senha = validarSenha(entrada.senha);
    const func = await this.funcionarios.buscar(dados.id_funcionario);
    if (!func) throw new ValidationError("Funcionário inválido", { id_funcionario: "Funcionário não encontrado" });
    if (!func.ativo) throw new BusinessRuleError("Funcionário desligado não pode ter usuário", { id_funcionario: "Funcionário desligado" });
    if (await this.usuarios.buscarPorFuncionario(dados.id_funcionario)) {
      throw new ConflictError("Esse funcionário já tem usuário", { id_funcionario: "Cada funcionário tem no máximo um usuário" });
    }
    const senha_hash = await AuthService.hash(senha);
    const id = await comConflito(() => this.usuarios.criar({ ...dados, senha_hash }), "Login já está em uso", "login");
    return { id_usuario: id, id_funcionario: dados.id_funcionario, login: dados.login, perfil: dados.perfil };
  }

  async atualizar(id: number, entrada: Record<string, unknown>, idAdminLogado: number) {
    const atual = await this.buscar(id);
    const dados = validarUsuario(entrada, { exigirFuncionario: false });
    const ativo = entrada.ativo === "1" || entrada.ativo === true || entrada.ativo === "on";
    if (id === idAdminLogado && (!ativo || dados.perfil !== "ADMIN")) {
      throw new BusinessRuleError("Você não pode desativar nem rebaixar o próprio usuário");
    }
    if (ativo && !atual.funcionario_ativo) throw new BusinessRuleError("O funcionário está desligado; reative-o antes");
    await comConflito(() => this.usuarios.atualizar(id, { login: dados.login, perfil: dados.perfil, ativo }), "Login já está em uso", "login");
    if (typeof entrada.nova_senha === "string" && entrada.nova_senha !== "") {
      await this.usuarios.atualizarSenha(id, await AuthService.hash(validarSenha(entrada.nova_senha, "nova_senha")));
    }
  }
}

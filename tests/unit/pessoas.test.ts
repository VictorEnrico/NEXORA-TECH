import { Cpf } from "../../src/models/Cpf";
import { Email } from "../../src/models/Email";
import { validarFuncionario } from "../../src/models/Funcionario";
import { validarDepartamento } from "../../src/models/Departamento";
import { estaBloqueado, validarSenha, validarUsuario } from "../../src/models/Usuario";
import { ValidationError } from "../../src/models/errors";

describe("Pessoas e acesso (RF02–RF05)", () => {
  it("U04: recusa CPF com dígito verificador errado", () => {
    expect(() => Cpf.criar("529.982.247-24")).toThrow(/dígito verificador/);
    expect(() => validarFuncionario({ nome: "Ana Lima", cpf: "52998224724", email: "ana@nexora.example", id_departamento: 1 })).toThrow(
      ValidationError,
    );
  });

  it("aceita CPF válido e normaliza", () => {
    expect(Cpf.criar("529.982.247-25").valor).toBe("52998224725");
    expect(Cpf.formatar("52998224725")).toBe("529.982.247-25");
    expect(() => Cpf.criar("111.111.111-11")).toThrow();
  });

  it("valida e-mail", () => {
    expect(Email.criar(" Ana@Nexora.example ").valor).toBe("ana@nexora.example");
    expect(() => Email.criar("ana@")).toThrow();
  });

  it("valida departamento com andar de 1 a 4", () => {
    expect(validarDepartamento({ nome: "RH", andar: "1" })).toEqual({ nome: "RH", andar: 1 });
    expect(() => validarDepartamento({ nome: "RH", andar: 5 })).toThrow(ValidationError);
  });

  it("aplica a política de senha", () => {
    expect(validarSenha("Nexora2026")).toBe("Nexora2026");
    expect(() => validarSenha("curta1")).toThrow();
    expect(() => validarSenha("somenteletras")).toThrow();
  });

  it("valida usuário e perfil", () => {
    expect(validarUsuario({ id_funcionario: "2", login: "Ana.Lima", perfil: "TECNICO" })).toEqual({
      id_funcionario: 2,
      login: "ana.lima",
      perfil: "TECNICO",
    });
    expect(() => validarUsuario({ id_funcionario: 2, login: "ana lima", perfil: "ROOT" })).toThrow(ValidationError);
  });

  it("detecta bloqueio por tempo (RNF06)", () => {
    const agora = new Date(2026, 11, 1, 10, 0, 0);
    expect(estaBloqueado({ bloqueado_ate: "2026-12-01 10:10:00" }, agora)).toBe(true);
    expect(estaBloqueado({ bloqueado_ate: "2026-12-01 09:59:00" }, agora)).toBe(false);
    expect(estaBloqueado({ bloqueado_ate: null }, agora)).toBe(false);
  });
});

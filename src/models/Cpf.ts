/** Objeto de valor CPF: guarda só os 11 dígitos e valida os dígitos verificadores. */
export class Cpf {
  private constructor(readonly valor: string) {}

  static criar(entrada: string): Cpf {
    const digitos = (entrada ?? "").replace(/\D/g, "");
    if (digitos.length !== 11 || /^(\d)\1{10}$/.test(digitos)) throw new Error("CPF inválido");
    const dv = (base: string, pesoInicial: number) => {
      const soma = [...base].reduce((acc, d, i) => acc + Number(d) * (pesoInicial - i), 0);
      const resto = (soma * 10) % 11;
      return resto === 10 ? 0 : resto;
    };
    const d1 = dv(digitos.slice(0, 9), 10);
    const d2 = dv(digitos.slice(0, 10), 11);
    if (d1 !== Number(digitos[9]) || d2 !== Number(digitos[10])) throw new Error("CPF inválido: dígito verificador não confere");
    return new Cpf(digitos);
  }

  static formatar(digitos: string): string {
    return digitos.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
  }
}

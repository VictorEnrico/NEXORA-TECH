export class Email {
  private constructor(readonly valor: string) {}

  static criar(entrada: string): Email {
    const s = (entrada ?? "").trim().toLowerCase();
    if (s.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new Error("E-mail inválido");
    return new Email(s);
  }
}

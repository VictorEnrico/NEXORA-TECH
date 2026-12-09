/** Objeto de valor MAC: aceita AA:BB:CC:DD:EE:FF, AA-BB-..., ou AABB.CCDD.EEFF e normaliza para AA:BB:CC:DD:EE:FF. */
export class EnderecoMac {
  private constructor(readonly valor: string) {}

  static criar(entrada: string): EnderecoMac {
    const hex = (entrada ?? "").replace(/[:\-.\s]/g, "").toUpperCase();
    if (!/^[0-9A-F]{12}$/.test(hex)) throw new Error("Endereço MAC inválido");
    return new EnderecoMac(hex.match(/.{2}/g)!.join(":"));
  }
}

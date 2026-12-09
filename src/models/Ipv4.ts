/** Utilitários de IPv4 usados pelos objetos de valor SubRede e EnderecoIP (RF10, RF12). */
export function ipParaInt(ip: string): number {
  const partes = (ip ?? "").trim().split(".");
  if (partes.length !== 4 || partes.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255 || (p.length > 1 && p.startsWith("0")))) {
    throw new Error(`Endereço IPv4 inválido: ${ip}`);
  }
  return partes.reduce((acc, p) => acc * 256 + Number(p), 0);
}

export function intParaIp(n: number): string {
  return [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join(".");
}

export function normalizarIp(ip: string): string {
  return intParaIp(ipParaInt(ip));
}

/** Converte a máscara (255.255.255.0) em prefixo (24); recusa máscaras não contíguas. */
export function mascaraParaPrefixo(mascara: string): number {
  const n = ipParaInt(mascara);
  const bin = n.toString(2).padStart(32, "0");
  if (!/^1*0*$/.test(bin)) throw new Error("Máscara inválida");
  const prefixo = bin.indexOf("0") === -1 ? 32 : bin.indexOf("0");
  if (prefixo < 8 || prefixo > 30) throw new Error("Máscara deve ficar entre /8 e /30");
  return prefixo;
}

export class SubRede {
  readonly rede: number;
  readonly prefixo: number;

  constructor(enderecoRede: string, mascara: string) {
    this.prefixo = mascaraParaPrefixo(mascara);
    this.rede = ipParaInt(enderecoRede);
    if (this.rede % this.tamanho !== 0) throw new Error("O endereço não é o endereço de rede para essa máscara");
  }

  get tamanho(): number {
    return 2 ** (32 - this.prefixo);
  }

  get broadcast(): number {
    return this.rede + this.tamanho - 1;
  }

  get cidr(): string {
    return `${intParaIp(this.rede)}/${this.prefixo}`;
  }

  /** IP utilizável por um host: dentro da faixa, sem ser o endereço de rede nem o de broadcast. */
  contemHost(ip: string): boolean {
    const n = ipParaInt(ip);
    return n > this.rede && n < this.broadcast;
  }
}

/** Testa se um IP cai num CIDR (ex.: 192.168.10.0/24). Usado no bloqueio por rede do RNF07. */
export function ipNoCidr(ip: string, cidr: string): boolean {
  const [base, prefixoTxt] = cidr.split("/");
  const prefixo = Number(prefixoTxt ?? 32);
  try {
    const tamanho = 2 ** (32 - prefixo);
    const rede = Math.floor(ipParaInt(base) / tamanho) * tamanho;
    const n = ipParaInt(ip);
    return n >= rede && n < rede + tamanho;
  } catch {
    return false;
  }
}

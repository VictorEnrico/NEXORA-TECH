/** Datas sempre como texto "AAAA-MM-DD HH:MM:SS" no horário local, iguais no MySQL e no SQLite. */
const p = (n: number) => String(n).padStart(2, "0");

export function agora(d = new Date()): string {
  return `${hoje(d)} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function hoje(d = new Date()): string {
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function paraDate(s: string): Date {
  const [data, hora = "00:00:00"] = s.split(" ");
  const [a, m, d] = data.split("-").map(Number);
  const [h, mi, se] = hora.split(":").map(Number);
  return new Date(a, m - 1, d, h, mi, se);
}

export function formatarData(s: string | null | undefined, comHora = true): string {
  if (!s) return "—";
  const [data, hora] = s.split(" ");
  const [a, m, d] = data.split("-");
  return comHora && hora ? `${d}/${m}/${a} ${hora.slice(0, 5)}` : `${d}/${m}/${a}`;
}

export function horasEntre(inicio: string, fim: string): number {
  return (paraDate(fim).getTime() - paraDate(inicio).getTime()) / 3_600_000;
}

export function dataValida(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return hoje(paraDate(s)) === s;
}

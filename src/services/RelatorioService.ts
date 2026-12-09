import { PRIORIDADES } from "../models/Chamado";
import { ValidationError } from "../models/errors";
import { FiltroRelatorio, RelatorioRepository } from "../repositories/RelatorioRepository";
import { dataValida, hoje, horasEntre } from "../utils/datas";

/** RF22: relatórios de chamados e de custo de manutenção para o gestor. */
export class RelatorioService {
  constructor(private repo: RelatorioRepository, private relogio: () => Date = () => new Date()) {}

  /** Lê o filtro; sem datas, usa o mês corrente. */
  lerFiltro(q: Record<string, unknown>): FiltroRelatorio {
    const d = this.relogio();
    const inicioPadrao = hoje(new Date(d.getFullYear(), d.getMonth(), 1));
    const fimPadrao = hoje(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    const inicio = typeof q.inicio === "string" && q.inicio ? q.inicio : inicioPadrao;
    const fim = typeof q.fim === "string" && q.fim ? q.fim : fimPadrao;
    if (!dataValida(inicio) || !dataValida(fim)) throw new ValidationError("Período inválido", { inicio: "Use datas válidas" });
    if (inicio > fim) throw new ValidationError("A data inicial é maior que a final", { inicio: "A data inicial é maior que a final" });
    const idDep = Number(q.id_departamento);
    return {
      inicio,
      fim,
      id_departamento: Number.isInteger(idDep) && idDep > 0 ? idDep : undefined,
      prioridade: PRIORIDADES.includes(q.prioridade as never) ? String(q.prioridade) : undefined,
    };
  }

  async gerar(f: FiltroRelatorio) {
    const [porDepartamento, porPrioridade, porStatus, resolvidos, custos] = await Promise.all([
      this.repo.chamadosPorDepartamento(f),
      this.repo.chamadosPorPrioridade(f),
      this.repo.chamadosPorStatus(f),
      this.repo.chamadosResolvidos(f),
      this.repo.custoPorDispositivo(f),
    ]);
    const total = porDepartamento.reduce((s, r) => s + Number(r.total), 0);

    // tempo de resolução (abertura → resolução), geral e por prioridade
    const media = (lista: number[]) => (lista.length ? lista.reduce((a, b) => a + b, 0) / lista.length : null);
    const horas = resolvidos.map((r) => ({ prioridade: r.prioridade, h: horasEntre(r.data_abertura, r.data_resolucao) }));
    const tempoPorPrioridade = [...PRIORIDADES, null].map((p) => {
      const lista = horas.filter((x) => x.prioridade === p).map((x) => x.h);
      return { prioridade: p, resolvidos: lista.length, media_horas: media(lista) };
    }).filter((x) => x.resolvidos > 0);

    return {
      filtro: f,
      total,
      porDepartamento: porDepartamento.map((r) => ({ ...r, total: Number(r.total) })),
      porPrioridade: porPrioridade.map((r) => ({ ...r, total: Number(r.total) })),
      porStatus: porStatus.map((r) => ({ ...r, total: Number(r.total) })),
      tempoResolucao: { resolvidos: horas.length, media_horas: media(horas.map((x) => x.h)), porPrioridade: tempoPorPrioridade },
      custos: custos.map((c) => ({ ...c, manutencoes: Number(c.manutencoes), custo_total: Number(c.custo_total) })),
      custoTotal: custos.reduce((s, c) => s + Number(c.custo_total), 0),
    };
  }
}

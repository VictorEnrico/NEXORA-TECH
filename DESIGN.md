# Nexora TI — Design System

Guia visual do sistema interno Nexora TI. Todo o CSS mora em `public/css/app.css` e usa os
tokens (variáveis CSS) descritos aqui. Se precisar de uma cor, espaçamento ou raio novo,
adicione um token antes de usar o valor solto.

## Princípios

1. **Claro antes de bonito.** Quem abre um chamado não pode se perder: uma ação principal por tela,
   rótulos explícitos, nada de ícone sem texto.
2. **Acessível por padrão (RNF08 — WCAG 2.1 AA).** Contraste de texto ≥ 4,5:1, foco sempre visível,
   tudo navegável por teclado, status nunca indicado só pela cor.
3. **Denso onde a TI trabalha, arejado onde o funcionário passa.** Tabelas de inventário e fila são
   compactas; painel, login e abertura de chamado têm mais respiro.
4. **Sem dependências externas.** O sistema roda só na rede interna (RNF07): nada de fontes, ícones ou
   scripts de CDN. A CSP do app só aceita arquivos do próprio servidor e não permite `style=""` inline.

## Cores

Paleta baseada em **índigo** (marca/ação) com **ciano** como acento da marca e neutros frios (slate).

### Tema claro

| Token | Valor | Uso | Contraste |
|---|---|---|---|
| `--bg` | `#f5f7fb` | Fundo da página | — |
| `--surface` | `#ffffff` | Cartões, tabelas, formulários | — |
| `--surface-2` | `#f1f4f9` | Cabeçalho de tabela, áreas secundárias | — |
| `--border` | `#e2e8f0` | Bordas e divisórias | — |
| `--text` | `#0f172a` | Texto principal | 17:1 no branco |
| `--muted` | `#475569` | Texto secundário, ajuda | 7,5:1 no branco |
| `--primary` | `#4f46e5` | Botão primário, item ativo | 6,3:1 com texto branco |
| `--primary-hover` | `#4338ca` | Hover do primário | 7,9:1 |
| `--primary-soft` | `#eef2ff` | Fundo de destaque suave | texto `#3730a3` 9:1 |
| `--link` | `#4338ca` | Links | 7,9:1 no branco |
| `--accent` | `#0891b2` | Detalhes decorativos da marca (nunca texto pequeno) | — |
| `--focus` | `#4f46e5` | Anel de foco | 6,3:1 (≥ 3:1 exigido) |

### Tema escuro

Ativado por `prefers-color-scheme: dark` ou pelo botão de tema (salvo em `localStorage`).

| Token | Valor | Contraste |
|---|---|---|
| `--bg` | `#0b1020` | — |
| `--surface` | `#111827` | — |
| `--surface-2` | `#172033` | — |
| `--border` | `#263248` | — |
| `--text` | `#e5e9f2` | 14:1 na surface |
| `--muted` | `#9aa6b8` | 7:1 na surface |
| `--link` | `#a5b4fc` | 8,5:1 na surface |
| `--primary` | `#4f46e5` | botão continua com texto branco (6,3:1) |
| `--focus` | `#a5b4fc` | 8,5:1 |

### Cores de estado

Sempre em par **fundo suave + texto escuro** (claro) ou **fundo escuro + texto claro** (escuro),
acompanhadas de texto (“Aberto”, “Crítica”), nunca só a cor.

| Estado | Uso | Claro (fundo / texto) | Escuro (fundo / texto) |
|---|---|---|---|
| success | Ativo, resolvido, criticidade baixa | `#ecfdf3` / `#166534` | `#0b2e1c` / `#86efac` |
| info | Aberto, prioridade média | `#eff6ff` / `#1d4ed8` | `#0f2246` / `#93c5fd` |
| warning | Em atendimento, em manutenção, alta | `#fffbeb` / `#92400e` | `#33240a` / `#fcd34d` |
| danger | Crítica, erros | `#fef2f2` / `#b91c1c` | `#3a1214` / `#fca5a5` |
| neutral | Fechado, inativo | `#f1f5f9` / `#334155` | `#1e293b` / `#cbd5e1` |

### Barra lateral

Sempre escura nos dois temas: fundo `#0b1020`, texto `#cbd5e1` (12:1), item ativo com fundo
`rgba(99,102,241,.18)`, texto branco e barra índigo à esquerda.

## Tipografia

- **Fonte:** pilha do sistema — `Inter, "Segoe UI Variable", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif`.
  Monoespaçada para MAC, IP e CPF: `ui-monospace, "Cascadia Code", Consolas, monospace`.
- **Escala (rem):** `0.8125` legenda · `0.875` pequeno · `1` corpo · `1.125` subtítulo · `1.375` h2 · `1.75–2` h1.
- **Pesos:** 400 corpo, 600 rótulos e cabeçalhos de tabela, 700 títulos e números de destaque.
- **Altura de linha:** 1.55 no corpo, 1.2 em títulos. Números de tabela com `tabular-nums`.

## Espaçamento, raios e sombras

- **Espaçamento:** múltiplos de 4px — `--s1` 4 · `--s2` 8 · `--s3` 12 · `--s4` 16 · `--s5` 24 · `--s6` 32 · `--s7` 48.
- **Raios:** `--r-sm` 8px (campos, botões) · `--r-md` 12px (cartões, tabelas) · `--r-lg` 20px (painéis de destaque) · pílula para selos.
- **Sombras:** `--shadow-sm` para cartões em repouso, `--shadow-md` para hover/menus,
  `--shadow-lg` para o menu lateral aberto no celular. No escuro as sombras viram borda.

## Layout

- **Desktop (≥ 1024px):** barra lateral fixa de 264px + área principal com barra superior fixa
  (título da seção, botão de tema, usuário). Conteúdo com largura máxima de 1280px.
- **Tablet (640–1023px):** barra lateral vira gaveta (off-canvas) aberta pelo botão “Menu”.
- **Celular (< 640px):** gaveta, formulários em coluna única, tabelas com rolagem horizontal,
  botões de ação ocupam a largura toda.
- Sem JavaScript o menu aparece aberto no topo — nada fica inacessível.

## Componentes

| Componente | Classe | Notas |
|---|---|---|
| Botão primário | `.botao` | Uma ação principal por tela |
| Botão secundário | `.botao.botao-secundario` | Contorno índigo |
| Botão pequeno / grande | `.botao-pequeno` / `.botao-grande` | |
| Botão-link | `.botao-link` | Ações dentro de tabelas (Editar, Liberar) |
| Cartão | `.cartao` | Superfície com borda + sombra suave |
| Destaque | `.destaque-acao` | Banner em gradiente da marca (painel) |
| Campo | gerado por `campo()` em `utils/viewHelpers.ts` | Rótulo, ajuda e erro ligados por `aria-describedby` |
| Filtros | `.filtros` | Grade fluida que quebra sozinha |
| Selo | `selo(status, texto)` | Pílula com ponto colorido + texto |
| Indicadores | `.numeros` | Cartões de número grande (painel) |
| Aviso | `.aviso-sucesso` / `.aviso-erro` | `role="status"` / `role="alert"` |
| Tabela | `table` | Cabeçalho fixo em cor suave, linhas com hover |
| Lista de dados | `.dados` | Pares rótulo/valor (detalhes) |

## Movimento

Transições curtas (120–200ms) em hover, foco e abertura da gaveta. Tudo é desligado com
`prefers-reduced-motion: reduce`.

## Checklist para telas novas

- [ ] Usa só tokens (sem hex solto no CSS de componente)
- [ ] Um `h1` por página; seções com `h2` e `aria-labelledby`
- [ ] Todo campo via `campo()` (rótulo + erro acessível)
- [ ] Testada com Tab do começo ao fim, nos dois temas e em 375px de largura
- [ ] Status com texto, não só cor

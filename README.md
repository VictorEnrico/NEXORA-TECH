# Nexora TI — inventário de TI e help desk

Sistema interno da **Nexora Technologies** para o inventário de TI e o help desk dos quatro andares,
implementado a partir do documento *Nexora Technologies — Engenharia de Software* (22 RFs e 12 RNFs).
O site institucional continua em `public/index.html` e agora tem o link **Nexora TI** para o login.

Stack: **Node.js + TypeScript**, Express 5, views EJS renderizadas no servidor, **MySQL** em produção
(SQLite embutido do Node para desenvolvimento e testes), Jest + Supertest.

## Como rodar

Requer Node.js 22.13+ (recomendado 24).

```bash
npm install
cp .env.example .env      # ajuste se quiser; os padrões já usam SQLite em ./data
npm run dev               # http://localhost:3000
```

No primeiro start em desenvolvimento o banco é criado e populado com dados fictícios.
Usuários de demonstração (senha `Nexora2026`, ou o valor de `SEED_PASSWORD`):

| Login | Perfil |
|---|---|
| `admin` | Administrador de TI |
| `tecnico` | Técnico de TI |
| `gestor` | Gestor |
| `funcionario`, `lucas` | Funcionário |

### Produção (MySQL, servidor na VLAN 40)

```bash
# .env: NODE_ENV=production, DB_CLIENT=mysql, DB_HOST/USER/PASSWORD/NAME, SESSION_SECRET (≥ 32 caracteres),
#       ALLOWED_NETWORKS com as VLANs 10, 20, 30 e 50, SEED_PASSWORD para o primeiro seed
npm run build
npm run db:migrate
npm run db:seed           # opcional: só roda com o banco vazio
npm start
```

## Arquitetura (MVC com camada de serviço)

```
src/
  models/         Regras de negócio puras (sem banco): Chamado, Vlan/Ipv4, Cpf, Manutencao, Perfil...
  repositories/   Acesso a dados: só SQL parametrizado, um por agregado
  services/       Casos de uso: validam, orquestram repositórios, abrem transações e publicam eventos
  controllers/    Recebem a requisição, chamam o serviço e escolhem a resposta (view ou JSON)
  views/          Templates EJS (a "V" do MVC)
  routes/         Mapa URL → controller, com a permissão de cada rota
  middlewares/    Login, perfis (RNF05), CSRF, rede interna (RNF07), tratamento de erros
  events/         Barramento dos eventos de domínio (seção 3.4)
  database/       Conexão MySQL/SQLite, migrações e seed
migrations/       001_inicial.sql (mysql/ e sqlite/) — mudanças novas entram como 002_..., 003_...
public/           Site institucional + CSS do sistema
tests/            unit/ (regras), integration/ (API + banco), system/ (fluxos S01–S03)
```

Cada contexto do DDD virou um serviço: Atendimento (`ChamadoService`, núcleo), Inventário,
Rede, Manutenção, Organização e Acesso (`PessoasService`, `UsuarioService`, `AuthService`) e Relatórios.
Os agregados se referenciam só por id. Os eventos `ManutencaoRegistrada`, `ManutencaoConcluida` e
`FuncionarioDesligado` atualizam o status do dispositivo e desativam o usuário dentro da mesma transação.

Todas as rotas respondem HTML para o navegador e JSON quando a requisição pede (`Accept: application/json`),
o que permite os testes de integração com os status do plano (201, 403, 409...).

## Rastreabilidade dos requisitos

| Requisito | Onde |
|---|---|
| RF01 login | `AuthService.login`, `/login` |
| RF02 usuários e perfis | `UsuarioService`, `/usuarios`; primeiro acesso do funcionário (sempre perfil FUNCIONARIO) em `/cadastro` |
| RF03 redefinir a própria senha | `AuthService.alterarSenha`, `/conta/senha` |
| RF04 departamentos | `PessoasService`, `/departamentos` |
| RF05 funcionários (CPF/e-mail únicos) | `models/Cpf.ts`, `PessoasService`, UNIQUE no banco |
| RF06–RF08 dispositivos, filtros, status | `InventarioService`, `/dispositivos` |
| RF09 servidores | `InventarioService`, `/servidores` |
| RF10–RF12 VLANs e IPs | `models/Vlan.ts`, `RedeService`, `/vlans/:id` |
| RF13–RF17 chamados | `models/Chamado.ts`, `ChamadoService`, `/chamados`, `/chamados/fila` |
| RF18 serviços no chamado | `ChamadoService.vincularServicos` |
| RF19–RF20 manutenções | `ManutencaoService`, `/manutencoes`, histórico em `/dispositivos/:id` |
| RF21 catálogo de serviços | `ServicoTIService`, `/servicos` |
| RF22 relatórios | `RelatorioService`, `/relatorios` |
| RNF01 inventário rápido | índices em `DISPOSITIVO_REDE` + paginação de 50 |
| RNF04 bcrypt custo ≥ 10 | `AuthService.hash` (`$2b$10$...`) |
| RNF05 acesso por perfil | `models/Perfil.ts` (matriz única) + `middlewares/auth.ts` |
| RNF06 bloqueio após 5 erros | `AuthService.login` (15 min) |
| RNF07 só rede interna | `middlewares/redeInterna.ts` + `ALLOWED_NETWORKS` (complementa a ACL do roteador) |
| RNF08 acessibilidade | rótulos em todos os campos, contraste ≥ 4,5:1, foco visível, link "pular para o conteúdo" |
| RNF09 chamado em ≤ 3 telas | painel → formulário → confirmação |
| RNF12 integridade | FKs e UNIQUE no esquema; nenhum `DELETE` de chamados ou manutenções |

RNF02, RNF03 e RNF10 dependem do ambiente de produção (medir com k6); RNF11 (backup diário com
retenção de 30 dias) é rotina de infraestrutura no servidor da VLAN 40.

## Testes

```bash
npm test                  # unitários, integração e sistema (SQLite em memória)
npm run test:coverage     # meta: 80% nas regras de domínio (src/models)
npm run lint
```

Os casos U01–U06, I01–I06 e S01–S03 da seção 4.2 estão em `tests/`, com o mesmo id no nome.
No CI (`.github/workflows/ci.yml`) os testes de integração rodam também contra MySQL 8.

## Premissas

- O esquema foi montado a partir das tabelas citadas no documento; se o `Banco_Nexora_SQL.sql` oficial
  tiver colunas diferentes, os ajustes entram como `migrations/002_...`.
- VLANs do seed: 10 Recepção e RH, 20 Laboratórios, 30 TI, 40 Servidores, 50 Gerência e Comercial, 60 Visitantes.
- Os dados de pessoas, CPFs e equipamentos do seed são fictícios.

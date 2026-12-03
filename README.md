# RP Cursos e Treinamentos — Plataforma

Site comercial, área do aluno e painel administrativo da **RP Cursos e Treinamentos**.

- **Site público**: catálogo com busca e filtros, páginas de curso, promoções, validação pública de certificados e contato via WhatsApp.
- **Área do aluno**: cursos, aulas (vídeo incorporado, texto, PDF, materiais), progresso persistido, certificados em PDF e perfil (LGPD).
- **Painel administrativo**: alunos (convite ou credenciais temporárias), matrículas, progresso, certificados, cursos e conteúdo, categorias, promoções, configurações do site, solicitações LGPD e auditoria.

Não há gateway de pagamento: matrícula paga e certificado são combinados pelo WhatsApp e liberados pelo administrador.

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript estrito · Tailwind CSS 4 · shadcn/ui · Lucide · Supabase (Postgres, Auth, Storage, RLS) via `@supabase/ssr` · React Hook Form + Zod · Recharts · pdf-lib + qrcode · Vitest · Playwright.

## Começando (ambiente local)

Pré-requisitos: Node 20+, pnpm 10+, Docker.

```bash
pnpm install
```

```bash
pnpm db:start
```

```bash
cp .env.example .env.local
```

Preencha `.env.local` com a URL e as chaves exibidas por `pnpm db:start` (`npx supabase status`).

```bash
pnpm db:reset
```

```bash
pnpm legacy:import -- --apply
```

```bash
ADMIN_EMAIL=voce@exemplo.com ADMIN_NAME="Seu Nome" pnpm bootstrap:admin
```

```bash
pnpm dev
```

- Site: http://localhost:3000 · Painel: http://localhost:3000/admin
- E-mails locais (confirmação, convite, recuperação): Mailpit em http://127.0.0.1:54324

## Scripts

| Script | O que faz |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm start` | Desenvolvimento, build e servidor de produção |
| `pnpm lint` / `pnpm typecheck` | ESLint e TypeScript (`next typegen` + `tsc`) |
| `pnpm test:unit` | Testes unitários (Vitest) |
| `pnpm test:db` | Testes de integração e segurança (RLS) contra o Supabase **local** |
| `pnpm test:e2e` | Testes ponta a ponta (Playwright) — sobe `pnpm dev` se necessário |
| `pnpm db:start` / `pnpm db:reset` / `pnpm db:types` | Supabase local, recriar banco, gerar tipos |
| `pnpm legacy:extract` | Extrai o conteúdo do site antigo para `data/legacy/` |
| `pnpm legacy:import` | Valida (simulação) e, com `-- --apply`, importa o conteúdo extraído |
| `pnpm bootstrap:admin` | Cria/promove o primeiro administrador (idempotente) |

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [MASTER_PLAN.md](MASTER_PLAN.md) | Objetivo, escopo, requisitos, etapas, riscos e critérios de aceite |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Arquitetura, rotas, decisões técnicas |
| [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) | Tabelas, funções, regras e políticas |
| [SECURITY.md](SECURITY.md) | Modelo de segurança, RLS, segredos, LGPD |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Cores, tipografia, componentes, acessibilidade, créditos de imagens |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Supabase em produção, Vercel/alternativas, SMTP, Google, backups |
| [MIGRATION_REPORT.md](MIGRATION_REPORT.md) | Relatório da extração do site antigo |
| [TASKS.md](TASKS.md) | Checklist por etapa e pendências |

## Estrutura

```
src/app/(site)        site público          src/app/aluno      área do aluno
src/app/(auth)        login, cadastro, convite, primeiro acesso
src/app/admin         painel administrativo src/app/api        PDF de certificados
src/lib/actions       Server Actions (validação Zod + autorização no servidor)
src/lib/supabase      clientes (servidor, navegador, público, admin)
supabase/migrations   esquema, funções, RLS, storage, configurações iniciais
scripts/              extração/importação do site antigo e bootstrap de admin
tests/                unit, integration (RLS) e e2e
```

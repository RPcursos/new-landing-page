# Arquitetura

## Visão geral

```
Navegador ──► Next.js 16 (App Router)
               ├─ Server Components (leitura via Supabase com a sessão do usuário → RLS)
               ├─ Server Actions (validação Zod + autorização + chamadas a funções SQL)
               ├─ Route Handler /api/certificados/[id]/pdf (PDF sob demanda)
               └─ proxy.ts (renova a sessão; não decide autorização)
                     │
                     ▼
               Supabase
               ├─ Postgres: tabelas com RLS + funções SECURITY DEFINER (regras de negócio)
               ├─ Auth: e-mail/senha, Google, convites, recuperação
               └─ Storage: course-covers, branding, avatars (públicos) · lesson-materials, certificates (privados)
```

Monólito simples: sem microsserviços, filas ou serviços pagos.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Next.js 16 com `proxy.ts` (antigo middleware) | O proxy só renova cookies de sessão. A autorização é feita na DAL (`src/lib/auth/dal.ts`) em cada layout/página/ação, pois proxies podem ser contornados. |
| `cacheComponents` desativado; ISR (`revalidate = 300`) no site público | Modelo de cache estável; leituras públicas usam um cliente **sem cookies** (`src/lib/supabase/public.ts`) para permitir cache; `revalidatePath` após alterações no painel. |
| Regras críticas em SQL | Progresso, matrícula própria, emissão/revogação de certificado, convites e estatísticas são funções `SECURITY DEFINER` com `set search_path = ''` e checagens próprias. O cliente nunca grava diretamente em `lesson_progress`, `certificates` ou `enrollments`. |
| Papel em `user_roles`, nunca em `user_metadata` | `user_metadata` é editável pelo usuário. Todo usuário nasce `student` (gatilho `handle_new_user`); `admin` só via script de bootstrap/service role. |
| Chave secreta somente em `src/lib/supabase/admin.ts` (`server-only`) | Usada apenas onde a sessão do usuário não basta: Admin API do Auth, resolução de username, rate limit, consumo de convites. |
| Login por username | `resolve_login_identifier` (somente service role) resolve o e-mail no servidor; a resposta é sempre genérica. Não há endpoint que revele o e-mail. |
| Alunos sem e-mail | E-mail interno `u-<hex>@accounts.invalid` (domínio reservado, RFC 2606/6761) — nunca exibido nem usado para envio. |
| Certificado como snapshot imutável | Dados (nome, curso, carga horária, datas, emissor) são copiados na emissão; o PDF é gerado sob demanda a partir do snapshot (pdf-lib + QR Code). Correções exigem reemissão (revoga e emite novo código). |
| Vídeos externos | YouTube (modo privacidade), Vimeo e Google Drive incorporados com `iframe` restrito; nada de vídeo no Storage (limites do plano gratuito). |
| Valores em centavos | Inteiros evitam erros de arredondamento. |
| Formulários | React Hook Form + Zod no cliente; **o mesmo esquema Zod é revalidado no servidor**. |

## Rotas

| Grupo | Rotas |
| --- | --- |
| Público `(site)` | `/`, `/cursos`, `/cursos/[slug]`, `/promocoes`, `/sobre`, `/certificados`, `/validar-certificado`, `/contato`, `/termos`, `/privacidade`, `sitemap.xml`, `robots.txt` |
| Autenticação `(auth)` | `/login`, `/cadastro`, `/recuperar-senha`, `/redefinir-senha`, `/primeiro-acesso`, `/convite/[token]`, `/auth/callback` (OAuth), `/auth/confirm` (links de e-mail) |
| Aluno | `/aluno`, `/aluno/cursos`, `/aluno/cursos/[slug]`, `/aluno/cursos/[slug]/aulas/[lessonId]`, `/aluno/certificados`, `/aluno/perfil` |
| Admin | `/admin`, `/admin/alunos(/novo, /[id])`, `/admin/matriculas`, `/admin/certificados`, `/admin/convites`, `/admin/cursos(/novo, /[id], /[id]/previa)`, `/admin/categorias`, `/admin/promocoes(/[id])`, `/admin/configuracoes(/faq, /depoimentos, /documentos)`, `/admin/solicitacoes`, `/admin/auditoria` |
| API | `/api/certificados/[id]/pdf` (RLS: titular ou admin; 410 se revogado) |

Áreas privadas usam `robots: noindex`.

## Fluxos principais

- **Cadastro público** → `signUpAction` (rate limit) → e-mail de confirmação → `/auth/confirm` → `/aluno`.
- **Login** → `signInAction`: e-mail ou username (resolvido no servidor), mensagens genéricas, rate limit por IP e por identificador, bloqueio de conta inativa e de senha temporária expirada.
- **Primeiro acesso** → a DAL redireciona para `/primeiro-acesso` enquanto `account_security.must_change_password` ou termos pendentes.
- **Convite** → admin gera token (somente o SHA-256 é salvo) → link `/convite/<token>` → `consume_invitation` (bloqueio de linha, uso único) → senha + termos → `/aluno`.
- **Estudo** → `set_lesson_completion` valida matrícula ativa e recalcula o progresso; ao atingir 100% a matrícula fica `completed` e, se o curso estiver em liberação automática, o certificado é emitido.
- **Certificado** → admin confirma o pagamento fora da plataforma → `admin_issue_certificate` → PDF sob demanda → validação pública por código.

## Organização do código

```
src/lib/auth/dal.ts          sessão, requireStudent/requireAdmin/assertAdmin
src/lib/actions/*.ts         ações públicas, do aluno e de convite
src/lib/actions/admin/*.ts   ações administrativas (withAdmin + auditoria)
src/lib/validation/*.ts      esquemas Zod compartilhados cliente/servidor
src/lib/data/*.ts            consultas reutilizáveis
src/lib/security/*.ts        tokens, rate limit, validação de uploads
src/lib/certificates/pdf.ts  geração do PDF
src/components/{site,course,auth,student,admin,shared,ui}
```

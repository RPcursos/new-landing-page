# Implantação

Nenhum serviço pago foi contratado. Todas as etapas abaixo cabem em planos gratuitos. **Decisão atual: Vercel Hobby para ambiente de teste** (ver seção 4). Confira sempre os limites atuais nas páginas de preços dos provedores.

## 1. Supabase (produção)

1. Crie um projeto em https://supabase.com (conta da instituição, plano Free, região `South America (São Paulo)`). Guarde a senha do banco em um cofre.
2. Aplique as migrações a partir do repositório:

```bash
npx supabase login
```

```bash
npx supabase link --project-ref SEU_PROJECT_REF
```

```bash
npx supabase db push
```

3. **Authentication → URL Configuration**
   - Site URL: `https://SEU-DOMINIO`
   - Redirect URLs: `https://SEU-DOMINIO/**`
4. **Authentication → Providers → Email**: confirmação de e-mail **ligada**; senha mínima 8; *Secure email change* — veja a observação abaixo.
5. **Authentication → Email Templates**: copie os modelos de `supabase/templates/` (confirmação, convite, recuperação, alteração de e-mail). Eles usam `{{ .SiteURL }}/auth/confirm?token_hash=...` e funcionam com o domínio configurado.
6. **Authentication → Multi-Factor**: TOTP habilitado (recomendado para administradores).
7. Chaves: *Project Settings → API Keys* → `publishable` (navegador) e `secret` (somente servidor).

> **Alteração de e-mail**: alunos criados sem e-mail usam um endereço interno `@accounts.invalid`. Para que consigam vincular um e-mail real, a confirmação deve ser enviada **apenas ao novo endereço** (`double_confirm_changes = false`, opção *Secure email change* desligada). O novo e-mail continua precisando ser confirmado pelo próprio aluno.

## 2. E-mail (SMTP próprio — obrigatório para produção)

O SMTP padrão do Supabase é apenas para testes (limite baixo por hora e entrega restrita). Configure em *Authentication → Emails → SMTP Settings*:

| Provedor | Plano gratuito (consulte valores atuais) | Configuração |
| --- | --- | --- |
| **Resend** | ~3.000 e-mails/mês, 100/dia | Host `smtp.resend.com`, porta 465, usuário `resend`, senha = API key; verificar domínio (SPF/DKIM) |
| **Brevo** | ~300 e-mails/dia | Host `smtp-relay.brevo.com`, porta 587, usuário/senha SMTP do painel; verificar domínio |

Use um remetente do domínio da instituição (ex.: `nao-responda@seudominio.com.br`). Depois, ajuste *Rate Limits → emails sent per hour*.

Sem SMTP: convites por **link (WhatsApp)** e **credenciais temporárias** continuam funcionando; confirmação de cadastro e recuperação de senha por e-mail ficam limitadas. **Não desative a confirmação de e-mail para contornar isso.**

## 3. Login com Google (opcional)

1. Google Cloud Console → crie um projeto → *APIs & Services → OAuth consent screen* (tipo External, nome "RP Cursos e Treinamentos", domínio autorizado `SEU-DOMINIO` e `SEU_PROJECT_REF.supabase.co`, escopos `email`, `profile`, `openid`).
2. *Credentials → Create OAuth client ID* (Web application):
   - Authorized JavaScript origins: `https://SEU-DOMINIO`
   - Authorized redirect URI: `https://SEU_PROJECT_REF.supabase.co/auth/v1/callback`
3. Supabase → *Authentication → Providers → Google*: cole Client ID e Secret e habilite.
4. Supabase → *Authentication → Settings*: **Allow manual linking** ligado (vínculo pelo perfil do aluno).
5. Na hospedagem: `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`.

Contas não são mescladas automaticamente: o aluno logado vincula o Google pelo perfil.

## 4. Hospedagem do Next.js — Vercel Hobby (ambiente de teste)

**Decisão (03/12/2026):** o projeto será publicado na **Vercel Hobby** como ambiente de **teste/homologação**, sem clientes pagantes nem faturamento real.

> A Vercel Hobby é restrita a uso pessoal e não comercial. Antes de usar o site em operação comercial real (divulgação a clientes, vendas de cursos/certificados), migre para uma opção que permita uso comercial: Vercel Pro (pago — requer autorização), Netlify, Render/Railway/Fly.io ou VPS. O código não depende de recursos exclusivos da Vercel, então a migração é só de configuração.

Passos na Vercel:

1. Em https://vercel.com, faça login com o GitHub e **Add New → Project → Import** do repositório `RPcursos/new-landing-page` (o branch com o código precisa estar no GitHub).
2. Framework: Next.js (detectado). Build `pnpm build`, install `pnpm install` (padrões). Node 20+.
3. Em **Settings → Environment Variables**, cadastre as variáveis abaixo (ambientes Production e Preview). Marque `SUPABASE_SECRET_KEY` e `RATE_LIMIT_SALT` como **Sensitive**.
4. `NEXT_PUBLIC_SITE_URL`: use a URL gerada (`https://<projeto>.vercel.app`) ou o domínio de teste. Cadastre a mesma URL no Supabase em *Authentication → URL Configuration* (Site URL e `https://<projeto>.vercel.app/**` nas Redirect URLs).
5. Deploy. Previews de branches usam URLs diferentes: para testar login em previews, adicione também `https://*-<sua-conta>.vercel.app/**` às Redirect URLs do Supabase (somente no projeto de teste).
6. Proteção opcional: *Settings → Deployment Protection* (Vercel Authentication) para que só a equipe acesse o ambiente de teste. Como é teste, recomenda-se também manter o site fora dos buscadores (ver abaixo).

Limites do Hobby relevantes (confira os atuais): funções serverless com tempo máximo reduzido, cota mensal de execução e banda; suficientes para testes. A geração de PDF de certificado roda em função serverless e cabe nesses limites.

**Evitar indexação no ambiente de teste:** defina `NEXT_PUBLIC_SITE_NOINDEX=true` na Vercel; o `robots.txt` passa a bloquear tudo e as páginas recebem `noindex`. Remova a variável no lançamento oficial.

Variáveis de ambiente (ver `.env.example`):

| Variável | Onde |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | pública |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (ou `NEXT_PUBLIC_SUPABASE_ANON_KEY`) | pública |
| `SUPABASE_SECRET_KEY` (ou `SUPABASE_SERVICE_ROLE_KEY`) | **secreta, somente servidor** |
| `NEXT_PUBLIC_SITE_URL` | pública (sem barra final) |
| `RATE_LIMIT_SALT` | secreta (valor aleatório longo) |
| `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` | pública (`true`/`false`) |
| `NEXT_PUBLIC_SITE_NOINDEX` | pública; `true` em ambientes de teste (bloqueia indexação) |

## 5. Primeiro administrador e conteúdo

Execute **no seu computador**, com as variáveis de produção em `.env.local` (nunca versionado):

```bash
ADMIN_EMAIL=responsavel@seudominio.com.br ADMIN_NAME="Nome Completo" pnpm bootstrap:admin
```

A senha é pedida sem eco. Depois, ative o MFA dessa conta.

Importar os cursos do site antigo (simulação, depois aplicação):

```bash
pnpm legacy:import
```

```bash
pnpm legacy:import -- --apply
```

## 6. Backups (plano gratuito)

O plano Free não oferece restauração self-service de backups. Rotina recomendada (semanal e antes de mudanças grandes):

```bash
npx supabase db dump --linked -f backups/roles.sql --role-only
```

```bash
npx supabase db dump --linked -f backups/schema.sql
```

```bash
npx supabase db dump --linked -f backups/data.sql --use-copy --data-only
```

Guarde os arquivos fora do repositório (ex.: drive da instituição com acesso restrito). Os arquivos do Storage (capas, materiais) devem ser baixados pelo painel do Supabase ou pela CLI de Storage. Restaure em um projeto novo com `psql` na ordem roles → schema → data.

## 7. Limites do plano gratuito do Supabase (confira os valores atuais)

- Banco de 500 MB, Storage de 1 GB, transferência mensal limitada, 50 mil usuários ativos/mês.
- **Projetos sem atividade por cerca de uma semana são pausados** — mantenha acesso regular ou reative pelo painel.
- Não envie vídeos ao Storage: use YouTube (não listado), Vimeo ou Google Drive. Vídeos "não listados" podem ser compartilhados por quem tiver o link; para restrição real, Vimeo com privacidade por domínio (plano pago — requer autorização).

## 8. Checklist de lançamento

- [ ] Migrações aplicadas (`db push`) e `pnpm db:types` sem diferenças
- [ ] URL do site e redirecionamentos no Supabase
- [ ] SMTP configurado e e-mails de teste recebidos
- [ ] Variáveis de ambiente na hospedagem (chave secreta só no servidor)
- [ ] Administrador criado e MFA ativo
- [ ] Cursos importados e revisados; aulas cadastradas nos cursos publicados
- [ ] WhatsApp, logo, textos e documentos legais revisados pelo cliente
- [ ] DNS + HTTPS; `NEXT_PUBLIC_SITE_URL` com o domínio final
- [ ] Hospedagem com uso comercial permitido (sair da Vercel Hobby) e `NEXT_PUBLIC_SITE_NOINDEX` removida
- [ ] `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm build` sem erros

# Segurança

## Princípios

1. **Autorização no servidor e no banco**, nunca só na interface. Cada Server Action, Route Handler e função SQL revalida quem está chamando.
2. **RLS em todas as tabelas** do schema `public` (defesa em profundidade). Tabelas privadas não têm nenhum privilégio para `anon`.
3. **Papel nunca vem de `user_metadata`** (editável pelo usuário). Papéis ficam em `user_roles`; todo cadastro nasce `student`.
4. **Menor privilégio**: a chave secreta (service role) só é usada no servidor, após validar a autorização, e apenas para o que a sessão do usuário não pode fazer.

## Segredos

- `SUPABASE_SECRET_KEY` (ou `SUPABASE_SERVICE_ROLE_KEY`): **somente servidor**, nunca com prefixo `NEXT_PUBLIC_`, carregada em `src/lib/server-env.ts` e `src/lib/supabase/admin.ts`, ambos com `import "server-only"` (o build falha se forem importados no navegador).
- `.env.local` e variantes estão no `.gitignore`; somente `.env.example` (sem valores reais) é versionado.
- Logs: argumentos de Server Actions **não são registrados** (`logging.serverFunctions: false` em `next.config.ts`); erros são registrados apenas com mensagens genéricas. Senhas, tokens e códigos nunca entram em `audit_logs`.

## Autenticação

| Item | Implementação |
| --- | --- |
| Cadastro público | Sempre `student`; confirmação de e-mail obrigatória (`enable_confirmations`); termos e privacidade aceitos com versão registrada. |
| Login | E-mail ou username; username resolvido no servidor por função exclusiva do service role; mensagem única "E-mail, usuário ou senha inválidos."; conta inativa e senha temporária expirada bloqueadas. |
| Enumeração | Respostas genéricas em login, recuperação de senha e convites; não existe endpoint que revele e-mail a partir de username. |
| Rate limiting | Janela fixa no Postgres com chaves em hash (`RATE_LIMIT_SALT`): cadastro 5/h por IP; login 30/15 min por IP e 8/15 min por identificador; recuperação 3/h por e-mail; validação de certificado e visualização/aceite de convite por IP; troca de senha, vínculo de e-mail e solicitações LGPD por usuário. Somam-se aos limites nativos do Supabase Auth. |
| Senhas | Mínimo de 8 caracteres com letras e números (servidor e Supabase). Senhas temporárias: 16 caracteres aleatórios (`crypto.randomInt`), exibidas **uma única vez**, nunca armazenadas pela aplicação (o Supabase guarda apenas o hash bcrypt), expiram em até 30 dias, troca obrigatória no primeiro acesso (DAL + `account_security`). |
| Convites | Token de 256 bits; somente o SHA-256 é salvo; expiração, uso único com bloqueio de linha (`consume_invitation`), revogação; gerar um novo convite revoga os pendentes. Senhas permanentes nunca aparecem em URLs. |
| E-mails internos | `@accounts.invalid` (domínio reservado) para alunos sem e-mail; nunca exibidos nem usados para envio. |
| Google | `enable_manual_linking` para vínculo explícito pelo próprio usuário logado; não há fusão automática de contas. |
| Administradores | Criados só pelo `scripts/bootstrap-admin.ts` (idempotente, sem senha fixa, senha lida sem eco e nunca impressa). Não existe cadastro público de administradores. **Recomendado: MFA (TOTP) para administradores** — já habilitado no `supabase/config.jsonc`. |

## Controle de acesso (RLS + funções)

| Ameaça | Proteção | Teste |
| --- | --- | --- |
| Aluno acessar o painel | `requireAdmin` (DAL) + funções admin checam `is_admin()` | e2e + integração |
| Aluno alterar o próprio papel | Sem política de escrita em `user_roles` | integração |
| Aluno alterar status/username/aceite | Gatilho `guard_profile_update` | integração |
| Acessar curso sem matrícula | `lesson_contents`/`lesson_materials` exigem `has_course_access` | integração |
| Ver certificado de outro aluno | RLS por `student_id`; rota do PDF consulta com a sessão do usuário | integração + e2e |
| Aluno emitir certificado | Sem política de escrita; funções `admin_*` | integração |
| Visitante ver aulas privadas | `anon` sem privilégios em conteúdo | integração |
| Convite reutilizado/expirado/revogado | `consume_invitation` | integração + e2e |
| Progresso em aula de outro curso | Gatilho `lesson_progress_validate` + `set_lesson_completion` | integração |
| IDOR em ações do painel | Toda ação usa `withAdmin` + IDs validados (UUID) + RLS | — |
| XSS | React escapa conteúdo; renderizador de Markdown próprio sem HTML bruto; vídeos só de provedores permitidos via `iframe` com `sandbox`; SVG não aceito em uploads | unitário |
| Injeção | Consultas parametrizadas (PostgREST); buscas sanitizadas | — |
| Uploads maliciosos | Tipo real pela assinatura binária, tamanho máximo, nomes aleatórios, buckets com MIME restrito | unitário |
| Open redirect | `safeNext` aceita só caminhos internos | unitário |
| Clickjacking/sniffing | Cabeçalhos `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS | — |

## LGPD

- Dados mínimos: nome, e-mail, telefone opcional, username, progresso. **Não** coletamos CPF, RG ou endereço.
- Aceite de termos e política com **versão** registrada; documentos versionados no painel.
- O aluno solicita suporte, correção ou exclusão em **Meu perfil**; o admin trata em **Solicitações**.
- Exclusão de conta pelo admin só é permitida sem certificados emitidos (certificados precisam permanecer verificáveis); nesses casos, a conta é desativada.
- A validação pública não exibe e-mail, telefone ou documentos; é possível exibir somente as iniciais dos sobrenomes (configuração).
- Textos legais iniciais são **minutas sujeitas à revisão do cliente e de assessoria jurídica**.

## Itens que dependem de configuração em produção

- [ ] SMTP próprio (sem ele, confirmações e recuperação ficam limitadas).
- [ ] `RATE_LIMIT_SALT` aleatório e exclusivo.
- [ ] MFA ativado na conta dos administradores e na conta do Supabase/hospedagem/GitHub.
- [ ] Revisar *Auth → URL Configuration* (Site URL e Redirect URLs) com o domínio final.
- [ ] Rotacionar as chaves se alguma for exposta.

## Como reportar

Problemas de segurança devem ser enviados ao responsável técnico em canal privado — não abra issue pública.

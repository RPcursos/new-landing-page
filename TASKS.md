# Tarefas

Legenda: ✅ concluído e testado · ⏳ pendente · 🔒 depende do cliente/credenciais

## Fase 1 — Fundação
- ✅ Next.js 16 + TypeScript estrito + Tailwind 4 + shadcn/ui
- ✅ Design system (cores, tipografia, componentes, acessibilidade)
- ✅ Supabase local (CLI + Docker), `config.jsonc`, modelos de e-mail em PT-BR
- ✅ Esquema, restrições e índices (migração 0100)
- ✅ Funções, gatilhos e permissões (0200) · RLS (0300) · Storage (0400) · configurações iniciais (0500)
- ✅ Extração do site antigo (Playwright) e importação idempotente com validação
- ✅ `.env.example`, `.gitignore` de segredos

## Fase 2 — Site público e autenticação
- ✅ Home com 14 seções configuráveis; catálogo (busca, filtros, ordenação, paginação); página de curso; promoções; sobre; certificados; contato; termos; privacidade
- ✅ WhatsApp (links codificados, botão flutuante, número configurável)
- ✅ Validação pública de certificados com rate limit
- ✅ SEO: metadata, Open Graph, canonical, sitemap, robots, JSON-LD; `noindex` em áreas privadas
- ✅ Cadastro, confirmação de e-mail, login por e-mail ou usuário, recuperação e redefinição de senha
- ✅ Convite por link, primeiro acesso com troca obrigatória de senha e aceite de termos
- ✅ Botões e vínculo do Google (código) · 🔒 credenciais do Google Cloud

## Fase 3 — Área do aluno
- ✅ Painel, meus cursos, ambiente de aula (vídeo, texto, materiais com URL assinada, link externo)
- ✅ Progresso persistido, retomar última aula, conclusão automática
- ✅ Certificados: lista, PDF sob demanda com QR Code, solicitação via WhatsApp
- ✅ Perfil: dados, senha, vínculo de e-mail e Google, solicitações LGPD

## Fase 4 — Painel administrativo
- ✅ Dashboard com dados reais e gráfico de progresso
- ✅ Alunos: busca, filtros, cadastro (convite por link/e-mail ou credenciais temporárias), edição, ativação, exclusão LGPD, anotações, novo convite, nova senha temporária, recuperação por e-mail
- ✅ Matrículas: criação com confirmação comercial, validade, suspensão, revogação, reativação, correção de progresso auditada
- ✅ Certificados: pendentes, emissão, emissão excepcional, reemissão, revogação, PDF, busca por código
- ✅ Cursos: CRUD, capa, duplicar, publicar, arquivar, módulos/aulas/materiais com reordenação, prévia
- ✅ Categorias, promoções (curso, certificado, combo), convites
- ✅ Configurações do site, FAQ, depoimentos (com confirmação de autorização), documentos legais versionados
- ✅ Solicitações LGPD e auditoria
- ✅ `scripts/bootstrap-admin.ts`

## Fase 5 — Qualidade
- ✅ Testes unitários (28): preços/promoções, WhatsApp, tokens, senhas, uploads, redirecionamento, vídeo, formatação, validações, extrator
- ✅ Testes de integração/RLS (28) com dois alunos e um admin: escalonamento de papel, campos protegidos, funções admin, username→e-mail, aulas sem matrícula, matrícula direta, progresso em outro curso, certificados (emissão, privacidade, revogação), convites (reuso, expiração, revogação), Storage
- ✅ Testes e2e (20): site público, cadastro com confirmação → inscrição → progresso → emissão → validação, credenciais temporárias → primeiro acesso, convite de uso único, aluno sem acesso ao admin/certificado alheio, responsividade em celular
- ✅ Lint, typecheck e build de produção
- ✅ Documentação (este arquivo, README, MASTER_PLAN, ARCHITECTURE, DATABASE_SCHEMA, SECURITY, DESIGN_SYSTEM, DEPLOYMENT, MIGRATION_REPORT)

### Correções encontradas pelos testes
- ✅ Credenciais temporárias não exigiam troca de senha: o GoTrue grava `app_metadata` depois do INSERT; os sinalizadores agora são aplicados explicitamente pela ação do servidor.
- ✅ Aceite de termos no primeiro acesso era bloqueado pelo gatilho do perfil (migração 0600).
- ✅ O servidor de desenvolvimento registrava argumentos de Server Actions (incluindo senhas): desativado em `next.config.ts`.

## Fase 6 — Produção
- 🔒 Projeto Supabase de produção + `db push`
- 🔒 SMTP (Resend ou Brevo) e domínio de e-mail verificado
- 🔒 Deploy de teste na Vercel Hobby (decisão de 03/12/2026; site indexável por requisito do cliente) — precisa do código no GitHub e das variáveis do Supabase
- ✅ Interruptor de emergência `SITE_OFFLINE` (503 em todas as rotas)
- ⏳ Antes da operação comercial real: migrar para hospedagem que permita uso comercial + domínio
- 🔒 Google OAuth (opcional)
- 🔒 Primeiro administrador + MFA
- 🔒 Conteúdo das aulas, logo, imagens autorizadas, confirmações do relatório de migração, revisão jurídica

## Pedido de matrícula com PIX (09/12/2026)
- ✅ Botão "Quero me matricular" leva a `/matricula/[curso]`: visitante cria conta (ou entra) e volta ao pedido após confirmar o e-mail
- ✅ Pedido com código `PED-XXXXXX`, WhatsApp obrigatório, valor congelado (taxa do certificado ou preço do curso, com promoção vigente)
- ✅ Página do pedido (`/aluno/pedidos/[código]`): chave PIX copiável, valor e botão "Enviar comprovante pelo WhatsApp" com todos os dados
- ✅ Painel `/admin/pedidos`: contador no menu e no painel, "Chamar no WhatsApp" (mensagem de pagamento pendente), "Liberar acesso" (cria a matrícula, auditado), "Recusar" com motivo e "Avisar no WhatsApp" após liberar
- ✅ Configurações → Pagamento (PIX): chave, recebedor e instruções
- 🔒 Chave PIX real do cliente (enquanto vazia, o aluno é orientado a combinar o pagamento pelo WhatsApp)

## Melhorias futuras (não iniciadas)
- ⏳ Avaliações/provas (a grade importada inclui o módulo "Avaliação Final" apenas como título)
- ⏳ Programa de indicação
- ⏳ Reordenação por arrastar e soltar (hoje: botões subir/descer, acessíveis por teclado)
- ⏳ Exportação CSV de alunos/matrículas
- ⏳ Notificações por e-mail para eventos do painel (requer SMTP)

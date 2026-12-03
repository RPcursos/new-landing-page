# Plano mestre — Plataforma RP Cursos e Treinamentos

> Fonte única de verdade sobre escopo e decisões. Decisões de arquitetura detalhadas em [ARCHITECTURE.md](ARCHITECTURE.md).

## 1. Objetivo

Substituir o site atual (construído em Lovable) por uma plataforma própria, funcional e segura, com três ambientes:

1. **Site comercial público** — apresentar a instituição e o catálogo, gerar contatos pelo WhatsApp e validar certificados.
2. **Área do aluno** — estudar os cursos, acompanhar o progresso e obter certificados.
3. **Painel administrativo** — operar alunos, matrículas, conteúdo, certificados, promoções e configurações sem depender de desenvolvedor.

## 2. Escopo

### Incluído
- Site público: home configurável (14 seções), catálogo com busca, filtros, ordenação e paginação, página de curso, promoções, sobre, certificados, contato, termos e privacidade, validação de certificados, SEO (metadata, Open Graph, sitemap, robots, canonical, JSON-LD).
- Autenticação Supabase: cadastro público (sempre aluno) com confirmação de e-mail, login por e-mail **ou usuário**, recuperação de senha, Google OAuth (habilitável), vínculo de Google e de e-mail no perfil.
- Contas criadas pelo administrador: **Fluxo A** convite (link de uso único pelo WhatsApp ou e-mail do Supabase) e **Fluxo B** usuário + senha temporária forte exibida uma única vez, com troca obrigatória no primeiro acesso.
- Área do aluno: painel, meus cursos, ambiente de aula (vídeo incorporado, texto, PDF/materiais por URL assinada, link externo), progresso persistido, retomar última aula, certificados (visualizar, baixar, validar, solicitar via WhatsApp), perfil e solicitações LGPD.
- Painel: dashboard com dados reais, alunos, matrículas, progresso com correção auditada, certificados (emissão, emissão excepcional, reemissão, revogação, PDF), cursos (CRUD, duplicar, arquivar, publicar, capa, módulos/aulas/materiais com reordenação, prévia), categorias, promoções (preço de curso, preço de certificado, combo), convites, configurações do site, FAQ, depoimentos reais, documentos legais versionados, solicitações, auditoria.
- Migração do site antigo: extração automatizada, importação idempotente com validação, relatório.

### Fora do escopo (decisão do projeto)
Gateway de pagamento, automação paga de WhatsApp, IA, multi-tenancy, microsserviços, avaliações/provas e programa de indicação (preparados conceitualmente, não implementados), hospedagem de vídeos próprios.

## 3. Requisitos funcionais (resumo)

| Área | Requisito | Status |
| --- | --- | --- |
| Público | Catálogo, filtros (categoria, modalidade, faixa de preço, promoção), ordenação, paginação | ✅ |
| Público | WhatsApp com mensagens padronizadas e codificadas; número configurável | ✅ |
| Público | Promoções com datas reais, sem contadores falsos; vencidas nunca exibidas | ✅ |
| Público | Validação de certificado (válido/revogado/não encontrado) sem dados sensíveis, com rate limit | ✅ |
| Auth | Cadastro público sempre como aluno; termos e privacidade aceitos e versionados | ✅ |
| Auth | Login por usuário com resolução segura no servidor; mensagens genéricas; rate limit | ✅ |
| Auth | Convite: token com hash, expiração, uso único, revogável, cursos pré-selecionados | ✅ |
| Auth | Senha temporária: nunca armazenada em texto puro; troca obrigatória (servidor + DAL) | ✅ |
| Auth | Google OAuth e vínculo de contas | ✅ código pronto — depende de credenciais |
| Aluno | Progresso = obrigatórias concluídas ÷ obrigatórias × 100, persistido e único | ✅ |
| Aluno | Certificado só liberado automaticamente quando o curso estiver configurado assim | ✅ |
| Admin | Correção de progresso com justificativa e auditoria | ✅ |
| Admin | Certificado com snapshot imutável, código de alta entropia, QR Code, PDF sob demanda | ✅ |
| Admin | Sem exclusão definitiva de registros com dependências (arquivar) | ✅ |
| LGPD | Dados mínimos, sem CPF/RG/endereço; solicitações de correção/exclusão | ✅ |

## 4. Requisitos não funcionais

- **Segurança**: RLS em todas as tabelas expostas; autorização revalidada em Server Actions, Route Handlers e funções SQL; chave secreta somente no servidor; nenhum segredo em logs. Ver [SECURITY.md](SECURITY.md).
- **Acessibilidade**: WCAG AA (contraste verificado), navegação por teclado, foco visível, `aria-*` em formulários, link "pular para o conteúdo", redução de movimento.
- **Desempenho**: páginas públicas com revalidação (ISR de 5 min), sem polling, imagens otimizadas pelo `next/image`.
- **Custo zero de infraestrutura**: compatível com os planos gratuitos do Supabase; sem serviços pagos contratados.
- **Portabilidade**: Next.js padrão (Vercel, Netlify, Render, VPS com Node).

## 5. Arquitetura (resumo)

Monólito Next.js com Server Components e Server Actions; Supabase como banco, autenticação e armazenamento. Regras críticas (progresso, matrícula, certificados, convites) vivem em **funções SQL SECURITY DEFINER** com `search_path` vazio e validação própria; RLS como defesa em profundidade. Detalhes em [ARCHITECTURE.md](ARCHITECTURE.md) e [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md).

## 6. Etapas

| Fase | Conteúdo | Status |
| --- | --- | --- |
| 1 | Fundação: projeto, design system, esquema, RLS, storage, extração/importação do legado | ✅ |
| 2 | Site público + autenticação | ✅ |
| 3 | Área do aluno + certificados em PDF | ✅ |
| 4 | Painel administrativo | ✅ |
| 5 | Testes (unitários, integração/RLS, e2e), build, documentação | ✅ |
| 6 | Produção: projeto Supabase, SMTP, domínio, Google OAuth, hospedagem, conteúdo das aulas | ⏳ depende do cliente |

## 7. Dependências externas (precisam do cliente)

1. **Projeto Supabase de produção** (plano gratuito) e as chaves — criar na conta do cliente.
2. **SMTP próprio** (Resend ou Brevo, planos gratuitos) — sem ele, o Supabase limita o envio a poucos e-mails por hora e só para membros da equipe.
3. **Hospedagem**: **decisão (03/12/2026): Vercel Hobby para o ambiente de teste/homologação**, sem clientes pagantes. Antes de operar comercialmente (vendas reais), migrar para plano/hospedagem que permita uso comercial (ver [DEPLOYMENT.md](DEPLOYMENT.md)). Nenhum plano pago foi contratado.
4. **Google Cloud** (OAuth client) para o login com Google — opcional.
5. **Conteúdo**: confirmações e materiais listados no [MIGRATION_REPORT.md](MIGRATION_REPORT.md) (WhatsApp, carga horária, logo, imagens, aulas, textos legais).

## 8. Riscos

| Risco | Impacto | Mitigação |
| --- | --- | --- |
| Cursos importados têm somente a grade (módulos), **sem aulas** | Aluno se inscreve e não tem conteúdo | Cadastrar aulas no painel; até lá, manter matrícula via WhatsApp ou despublicar cursos sem conteúdo |
| Limite de e-mail do SMTP padrão do Supabase | Confirmações e convites não chegam | Configurar SMTP antes do lançamento; convites por link (WhatsApp) não dependem de e-mail |
| Vercel Hobby não permite uso comercial | Violação dos termos se usado em operação real | Cliente ciente; plano pago da Vercel antes de atender clientes reais. Interruptor `SITE_OFFLINE` para tirar do ar em caso de uso indevido |
| Textos legais são minutas | Risco jurídico | Revisão por assessoria jurídica (marcado na página) |
| Divergência de carga horária no site antigo | Informação incorreta | Importado "80 horas" (página do curso); confirmar com o cliente |
| Vídeos "não listados" do YouTube podem ser compartilhados | Conteúdo acessível fora da plataforma | Documentado; usar Vimeo com restrição de domínio se necessário |
| Plano gratuito do Supabase pausa projetos inativos e não tem backup automático acessível | Indisponibilidade/perda de dados | Rotina de backup manual documentada |
| Prazos (protótipo sexta / entrega quarta) | — | Funcionalidades entregues e testadas; a fase 6 depende de credenciais e conteúdo do cliente |

## 9. Critérios de aceite

- [x] Nenhum dado de banco em `localStorage`; nenhum botão sem função; nenhum mock tratado como pronto.
- [x] Visitante não acessa aulas privadas; aluno não acessa o painel, cursos sem matrícula, certificados de terceiros, nem altera papel.
- [x] Aluno não emite certificado nem grava progresso fora das funções validadas.
- [x] Convite reutilizado, expirado ou revogado é recusado.
- [x] Progresso em aula de outro curso é recusado pelo banco.
- [x] Promoções vencidas não aparecem; preços e descontos corretos.
- [x] Lint, typecheck, testes (unitários, integração, e2e) e build passando.
- [ ] Ambiente de produção configurado (fase 6).

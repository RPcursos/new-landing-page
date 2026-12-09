# Esquema do banco de dados

Migrações versionadas em `supabase/migrations/` (aplicar em ordem; `pnpm db:reset` recria o banco local). Tipos TypeScript gerados em `src/types/database.ts` (`pnpm db:types`).

Convenções: chaves UUID, `created_at`/`updated_at` com gatilho, valores monetários em **centavos** (inteiros ≥ 0), textos com limites de tamanho, enums para estados.

## Tabelas

| Tabela | Finalidade | Regras principais |
| --- | --- | --- |
| `profiles` | Dados do usuário (1:1 com `auth.users`) | `username` único (`citext`, `^[a-z0-9][a-z0-9._-]{2,29}$`); telefone validado; status `active/inactive`; versão dos termos aceitos. Aluno não altera username, status nem aceite (gatilho `guard_profile_update`); nome bloqueado após certificado emitido. |
| `user_roles` | Papéis (`student`, `admin`) | PK (user_id, role). Somente leitura para usuários. |
| `account_security` | `must_change_password`, expiração da senha temporária, `uses_internal_email` | Escrita somente pelo servidor. |
| `categories` | Categorias do catálogo | `slug` único. |
| `courses` | Cursos | `slug` e `legacy_id` únicos; status `draft/published/archived`; coerência de preço (gratuito = 0, pago > 0); autoinscrição só em curso gratuito; preço de certificado só se houver certificado; modo de liberação `manual/automatic`. |
| `course_modules`, `lessons` | Grade e aulas | `lessons.course_id` sincronizado com o módulo (gatilho); `is_required`, `is_preview`. |
| `lesson_contents` | Texto e links da aula | URLs somente `https://`. Leitura só com matrícula ativa, admin ou aula de prévia. |
| `lesson_materials` | Arquivos (Storage privado) ou links | Exatamente uma origem; caminho começa pelo `course_id`. |
| `enrollments` | Matrículas | Única por (aluno, curso); status `active/completed/suspended/revoked/expired`; origem `self/admin/invitation`; validade posterior ao início; progresso calculado. |
| `enrollment_requests` | Pedidos de matrícula | Código `PED-XXXXXX`; status `pending/approved/rejected/cancelled`; no máximo um pendente por (aluno, curso); valor e WhatsApp congelados no pedido. Aluno lê os próprios; escrita só pelas funções `request_enrollment`, `cancel_enrollment_request`, `admin_approve_enrollment_request` (cria a matrícula) e `admin_reject_enrollment_request`. |
| `lesson_progress` | Progresso por aula | Único por (matrícula, aula); `completed ⇔ completed_at`; a aula precisa pertencer ao curso da matrícula (gatilho). |
| `certificates` | Certificados emitidos | Código `RP-XXXX-XXXX-XXXX-XXXX` (80 bits) único; snapshot JSON imutável; um certificado válido por matrícula; revogação exige motivo; emissão excepcional exige justificativa; `replaces_certificate_id` para reemissões. |
| `promotions`, `promotion_courses` | Promoções | Datas coerentes; combo com quantidade e preço; preço promocional menor que o original (gatilho). |
| `invitations`, `invitation_courses` | Convites | Somente `token_hash` (SHA-256); expiração, uso e revogação. |
| `site_settings` | Configurações (JSON por chave) | Editáveis no painel. |
| `testimonials`, `faqs` | Conteúdo institucional | Depoimentos só publicados manualmente, com confirmação de autorização. |
| `legal_documents` | Termos e privacidade versionados | Única versão vigente por tipo. |
| `student_notes` | Anotações internas | Somente admin. |
| `privacy_requests` | Suporte/correção/exclusão (LGPD) | Aluno cria e lê as próprias. |
| `audit_logs` | Auditoria | Inserção por funções/admin; sem update/delete. |
| `rate_limits` | Janelas de limite por chave (hash) | Inacessível pela API. |

## Funções principais

| Função | Quem executa | Descrição |
| --- | --- | --- |
| `is_admin()`, `is_active_user()`, `has_course_access(course)`, `can_view_course(course)` | todos | Usadas pelas políticas RLS. |
| `enroll_self(course)` | aluno | Inscrição em curso gratuito, publicado e com autoinscrição. |
| `set_lesson_completion(lesson, bool)`, `touch_lesson(lesson)` | aluno | Valida matrícula ativa; recalcula progresso. |
| `recompute_enrollment_progress(enrollment)` | interno | % = obrigatórias concluídas ÷ obrigatórias × 100; conclui/reabre matrícula; emissão automática quando configurada. |
| `accept_legal_terms(terms, privacy)` | aluno | Registra aceite da versão vigente (migração 0600). |
| `admin_set_lesson_progress(enrollment, lesson, bool, reason)` | admin | Correção com justificativa e auditoria. |
| `admin_issue_certificate`, `admin_revoke_certificate`, `admin_reissue_certificate` | admin | Ciclo de vida do certificado. |
| `validate_certificate(code)` | todos | Retorna somente nome (ou iniciais), curso, carga horária, datas e status. |
| `admin_dashboard_stats()`, `admin_list_students(...)`, `admin_get_student_account(id)` | admin | Painel (e-mails internos ocultados). |
| `resolve_login_identifier(username)`, `hit_rate_limit(...)`, `consume_invitation(hash)` | **somente service role** | Login por username, rate limit, convites. |

Todas as funções `SECURITY DEFINER` usam `set search_path = ''`. Permissões de execução são concedidas explicitamente e revogadas por padrão para funções futuras.

## Storage

| Bucket | Público | Limite | Tipos | Acesso |
| --- | --- | --- | --- | --- |
| `course-covers` | sim | 2 MB | JPG, PNG, WebP | escrita admin |
| `branding` | sim | 1 MB | PNG, JPG, WebP, ICO (SVG aceito pelo bucket, mas bloqueado pelo app) | escrita admin |
| `avatars` | sim | 1 MB | JPG, PNG, WebP | pasta do próprio usuário |
| `lesson-materials` | não | 10 MB | PDF, imagens, DOCX, PPTX, XLSX, ZIP | leitura por matrícula (URL assinada de 30 min) |
| `certificates` | não | 5 MB | PDF | reservado (PDFs são gerados sob demanda) |

O tipo real dos arquivos é verificado pela assinatura binária no servidor (`src/lib/security/uploads.ts`).

## Migrações

| Arquivo | Conteúdo |
| --- | --- |
| `…000100_core_schema.sql` | Extensões, enums, tabelas, restrições, índices |
| `…000200_functions_triggers.sql` | Funções, gatilhos, permissões |
| `…000300_rls_policies.sql` | RLS e políticas |
| `…000400_storage.sql` | Buckets e políticas de Storage |
| `…000500_default_settings.sql` | Configurações iniciais e minutas legais |
| `…000600_terms_acceptance_fix.sql` | Correção: aceite de termos pelo aluno |

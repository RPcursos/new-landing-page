-- =============================================================================
-- Configurações iniciais. Somente dados comerciais informados pelo cliente.
-- Tudo aqui é editável em /admin/configuracoes.
-- =============================================================================

insert into public.site_settings (key, value, is_public) values
('company', jsonb_build_object(
  'name', 'RP Cursos e Treinamentos',
  'cnpj', '63.653.491/0001-90',
  'president_name', 'Rogener Peniche',
  'address', null,
  'logo_url', null,
  'favicon_url', null
), true),
('contact', jsonb_build_object(
  'whatsapp', '5594981084394',
  'whatsapp_display', '(94) 98108-4394',
  'email', null,
  'instagram_url', 'https://www.instagram.com/rpcursose',
  'facebook_url', 'https://www.facebook.com/share/18eWUhVFQR/',
  'business_hours', null
), true),
('home', jsonb_build_object(
  'hero_eyebrow', 'Cursos livres de qualificação profissional',
  'hero_title', 'Conhecimento que transforma o seu futuro profissional.',
  'hero_subtitle', 'Encontre cursos e treinamentos para desenvolver suas habilidades e conquistar novas oportunidades.',
  'hero_image_url', null,
  'benefits', jsonb_build_array(
    jsonb_build_object('title', 'Estude no seu ritmo', 'text', 'Acesse as aulas online quando e onde for melhor para você.'),
    jsonb_build_object('title', 'Matrícula gratuita', 'text', 'Inscreva-se gratuitamente nos cursos e acompanhe seu progresso na área do aluno.'),
    jsonb_build_object('title', 'Certificado opcional', 'text', 'Ao concluir, solicite seu certificado com código de autenticidade verificável online.'),
    jsonb_build_object('title', 'Atendimento direto', 'text', 'Tire dúvidas e faça sua matrícula falando com a equipe pelo WhatsApp.')
  ),
  'steps', jsonb_build_array(
    jsonb_build_object('title', 'Escolha o curso', 'text', 'Navegue pelo catálogo e conheça o conteúdo programático de cada curso.'),
    jsonb_build_object('title', 'Crie sua conta', 'text', 'Cadastre-se gratuitamente e inscreva-se no curso escolhido.'),
    jsonb_build_object('title', 'Estude e conclua', 'text', 'Acompanhe as aulas e marque seu progresso na área do aluno.'),
    jsonb_build_object('title', 'Solicite o certificado', 'text', 'Após a conclusão, solicite o certificado pelo WhatsApp. Ele é liberado após a confirmação.')
  ),
  'about_title', 'Sobre a RP Cursos e Treinamentos',
  'about_text', 'A RP Cursos e Treinamentos oferece cursos livres de qualificação profissional nas áreas administrativa, de saúde, operacional e de comércio, com estudo online e certificação opcional.',
  'final_cta_title', 'Ficou com alguma dúvida?',
  'final_cta_text', 'Fale com nossa equipe pelo WhatsApp e receba orientação sobre cursos, matrícula e certificados.'
), true),
('certificate', jsonb_build_object(
  'responsible_name', 'Rogener Peniche',
  'responsible_role', 'Presidente',
  'body_text', 'concluiu o curso livre de qualificação profissional',
  'info_text', 'O certificado é opcional e emitido após a conclusão do curso e a confirmação do pagamento. Cada certificado possui um código de autenticidade que pode ser validado nesta página.',
  'legal_notice', 'Curso livre, sem exigência de autorização prévia do MEC, conforme a legislação aplicável a cursos livres.'
), true),
('certificate_validation', jsonb_build_object('show_full_name', true), true),
('seo', jsonb_build_object(
  'title', 'RP Cursos e Treinamentos',
  'description', 'Cursos livres de qualificação profissional online, com matrícula gratuita e certificado opcional.',
  'og_image_url', null
), true),
('footer', jsonb_build_object(
  'text', 'Cursos livres de qualificação profissional.'
), true),
('legal', jsonb_build_object('terms_version', '2026-12-v1-minuta', 'privacy_version', '2026-12-v1-minuta'), true)
on conflict (key) do nothing;

insert into public.legal_documents (kind, version, title, content, is_current) values
('terms', '2026-12-v1-minuta', 'Termos de Uso', $terms$
> **Minuta inicial sujeita à revisão do cliente e de assessoria jurídica.** Este texto não foi revisado juridicamente.

## 1. Sobre a plataforma
A plataforma da RP Cursos e Treinamentos (CNPJ 63.653.491/0001-90) disponibiliza cursos livres de qualificação profissional em formato online.

## 2. Cadastro
O usuário é responsável pela veracidade dos dados informados e pela guarda de sua senha. A conta é pessoal e intransferível.

## 3. Matrícula e acesso
A matrícula em cursos gratuitos pode ser feita pelo próprio aluno. Cursos e certificados pagos são contratados diretamente com a equipe comercial, e o acesso é liberado após confirmação.

## 4. Certificados
Certificados são emitidos conforme as regras de cada curso e possuem código de autenticidade. A emissão pode ser revogada em caso de fraude ou erro material.

## 5. Uso adequado
É proibido compartilhar o acesso, reproduzir ou distribuir o conteúdo dos cursos sem autorização.

## 6. Contato
Dúvidas podem ser enviadas pelos canais de atendimento informados no site.
$terms$, true),
('privacy', '2026-12-v1-minuta', 'Política de Privacidade', $privacy$
> **Minuta inicial sujeita à revisão do cliente e de assessoria jurídica.** Este texto não foi revisado juridicamente.

## 1. Dados coletados
Coletamos somente os dados necessários para a prestação do serviço: nome completo, e-mail, telefone (opcional), nome de usuário, dados de acesso e registros de progresso nos cursos.

## 2. Finalidade
Os dados são utilizados para criar e manter sua conta, liberar o acesso aos cursos, registrar seu progresso, emitir e validar certificados e prestar atendimento.

## 3. Compartilhamento
Não vendemos dados pessoais. Os dados são processados por fornecedores de infraestrutura (hospedagem, banco de dados e envio de e-mails) estritamente para operar a plataforma.

## 4. Validação de certificados
A página pública de validação exibe somente o nome do titular, o curso, a carga horária e as datas do certificado. Não exibimos e-mail, telefone ou documentos.

## 5. Seus direitos (LGPD)
Você pode solicitar acesso, correção ou exclusão dos seus dados pela área do aluno. Alguns registros (como certificados emitidos e registros de auditoria) podem ser mantidos para cumprimento de obrigações legais e para garantir a autenticidade de documentos emitidos.

## 6. Segurança
Adotamos controle de acesso, criptografia em trânsito e registros de auditoria para proteger seus dados.
$privacy$, true)
on conflict (kind, version) do nothing;

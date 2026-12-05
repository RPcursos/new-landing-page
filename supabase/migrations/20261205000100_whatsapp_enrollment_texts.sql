-- Textos do site para o modelo comercial definido pelo cliente:
-- curso gratuito, taxa referente ao certificado, matrícula pelo WhatsApp e
-- liberação do curso pelo painel após a confirmação.
update public.site_settings
set value = value || jsonb_build_object(
  'steps', jsonb_build_array(
    jsonb_build_object('title', 'Escolha o curso', 'text', 'Navegue pelo catálogo e conheça o conteúdo programático de cada curso.'),
    jsonb_build_object('title', 'Matricule-se pelo WhatsApp', 'text', 'Clique em "Quero me matricular" e fale com a nossa equipe. O curso é gratuito: você paga apenas a taxa do certificado.'),
    jsonb_build_object('title', 'Receba o acesso', 'text', 'Após a confirmação, o curso é liberado na sua área do aluno.'),
    jsonb_build_object('title', 'Estude e receba o certificado', 'text', 'Assista às aulas, conclua o curso e baixe seu certificado com código de autenticidade.')
  ),
  'benefits', jsonb_build_array(
    jsonb_build_object('title', 'Estude no seu ritmo', 'text', 'Acesse as aulas online quando e onde for melhor para você.'),
    jsonb_build_object('title', 'Cursos gratuitos', 'text', 'Você não paga pelo curso: a taxa é referente apenas ao certificado.'),
    jsonb_build_object('title', 'Certificado verificável', 'text', 'Certificado digital com código e QR Code de autenticidade, que pode ser validado online.'),
    jsonb_build_object('title', 'Atendimento direto', 'text', 'Tire dúvidas e faça sua matrícula falando com a equipe pelo WhatsApp.')
  )
), updated_at = now()
where key = 'home';

update public.site_settings
set value = value || jsonb_build_object('info_text',
  'O curso é gratuito; a taxa é referente ao certificado e é paga na matrícula. O certificado é emitido após a conclusão do curso e possui um código de autenticidade que pode ser validado nesta página.'),
  updated_at = now()
where key = 'certificate';

update public.site_settings
set value = value || jsonb_build_object('description',
  'Cursos livres de qualificação profissional online e gratuitos. Você paga apenas pelo certificado, com código de autenticidade verificável.'),
  updated_at = now()
where key = 'seo';

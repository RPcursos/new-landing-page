# Relatório de migração do site antigo

- **Origem**: https://rpcursosetreinamentos.lovable.app/ e `/cursos` (somente páginas públicas; nenhuma área privada foi acessada).
- **Extração**: `pnpm legacy:extract` (`scripts/extract-legacy-content.ts`, Playwright) em 03/12/2026 → `data/legacy/*.json`.
- **Importação**: `pnpm legacy:import` (simulação com validação Zod) e `-- --apply` (`scripts/import-legacy-content.ts`). Idempotente: reexecutar não duplica (chave `legacy_id`); sem `--overwrite`, registros existentes não são alterados.
- URLs originais preservadas em `courses.legacy_source_url`.

## Números

| Item | Encontrado | Importado |
| --- | --- | --- |
| Cursos | 69 (o site declara 69) | 69, publicados, gratuitos, matrícula pelo WhatsApp (sem autoinscrição) |
| Categorias | 2 | 2 — Setor Administrativo e de Saúde (41) · Setor Operacional e de Comércio (28) |
| Módulos da grade curricular | 829 | 829 (títulos; **sem aulas**) |
| Perguntas frequentes | 8 | 8 — 5 publicadas, 3 marcadas "em revisão" |
| Promoções | 1 (combo) | "Combo 2 certificados" por R$ 100,00, ativa, sem data de término (confirmado pelo cliente em 05/12/2026; o site antigo dizia 3 por R$ 100,00) |
| Imagens de cursos | 12 imagens distintas | 12, copiadas para o Storage (`course-covers/legacy/`), uso autorizado pelo cliente em 05/12/2026 |

Dados por curso importados: título, slug, categoria, descrição curta, objetivos ("O que você vai aprender"), relevância no mercado, carga horária, duração (3 meses), modalidade (Online), nível (Iniciante), taxa do certificado (R$ 59,99 para todos os cursos, definida pelo cliente em 05/12/2026; o site antigo mostrava R$ 49,99), módulos.

Dados institucionais: nome, CNPJ 63.653.491/0001-90, presidente Rogener Peniche, WhatsApp, Instagram, Facebook e o texto "Sobre".

## Decisões do cliente (05/12/2026)

- **Modelo comercial**: o curso é gratuito; a taxa (R$ 59,99) é referente ao certificado e é paga na matrícula. O botão "Quero me matricular" abre o WhatsApp com o nome do curso; após a confirmação, a equipe libera o curso em *Matrículas*. No painel, isso corresponde a curso **Gratuito** com **autoinscrição desligada**.
- **Carga horária**: 80 horas.
- **Combo**: 2 certificados por R$ 100,00.
- **Imagens e logo**: usar as imagens dos cursos e a logo do site antigo.
- **Vídeos**: YouTube não listado no início (limitação: quem tiver o link consegue assistir).
- **Endereço**: não exibir (escola 100% online).

## Divergências

| Divergência | Decisão | Ação do cliente |
| --- | --- | --- |
| **Carga horária**: o catálogo mostra "80h a 120h" (59 cursos) ou "60h a 80h" (10 cursos); a página de cada curso e a grade mostram **"80 horas"** | Importado 80 horas (página de detalhe, coerente com a grade) | Confirmar a carga horária real de cada curso (impacta o certificado) |
| **WhatsApp**: o briefing informa 559481084394; o site usa **5594981084394** (celular com 9º dígito) | Usado 5594981084394 | Confirmar o número (editável em Configurações) |
| Combo de certificados divulgado como "por tempo limitado", sem datas | Importado sem data de término | Informar início/fim reais ou encerrar no painel |
| O texto "Como funciona" cita apostila em PDF por e-mail e teste final de 5 questões com 70% | Não implementado (avaliações estão fora do escopo; a grade importada mantém o módulo "Avaliação Final" apenas como título) | Decidir como tratar a avaliação final |
| FAQ: respostas sobre certificado/teste, inscrição "em instantes" e formulário de contato descrevem o funcionamento antigo | Importadas **não publicadas** | Revisar em Configurações → Perguntas frequentes |

## Conteúdo não importado (de propósito)

| Conteúdo | Motivo |
| --- | --- |
| Depoimentos ("baseados em relatos", nomes genéricos) | Não verificáveis — o projeto proíbe depoimentos fictícios. Cadastre depoimentos reais e autorizados no painel. |
| "12 pessoas vendo agora", "4.9/5", "5.000+ alunos", estatísticas de mercado | Indicadores não comprovados / contadores falsos |
| Programa de indicação, quiz "teste de perfil", chatbot "Rosa" | Fora do escopo |
| Galeria de certificados e parceiros | Sem autorização de uso de imagem |
| Dados bancários (PIX/agência/conta) | Pagamentos são combinados pelo WhatsApp; dados financeiros não devem ficar expostos no site |
| Layout do site antigo | Novo design system próprio |

## Materiais a solicitar ao cliente

1. **Conteúdo das aulas** de cada curso (vídeos — links do YouTube/Vimeo/Drive —, textos e PDFs/apostilas). Hoje os cursos têm somente a grade; um aluno inscrito não tem aulas para estudar. Recomendação: publicar inicialmente apenas cursos com conteúdo ou manter o fluxo de matrícula via WhatsApp.
2. **Logo** em alta resolução (PNG transparente ou SVG) e favicon.
3. **Autorização** para usar as imagens do site antigo ou fotos próprias.
4. Confirmação do **WhatsApp**, **e-mail de contato**, endereço (se desejar exibir) e horário de atendimento.
5. Confirmação da **carga horária** de cada curso e do texto do certificado (responsável, cargo, observação legal sobre curso livre).
6. Datas e regras do **combo de certificados** e demais preços.
7. Revisão jurídica dos **termos de uso** e da **política de privacidade** (as versões atuais são minutas).
8. Depoimentos reais com autorização por escrito, se desejar exibi-los.

## Reexecução

```bash
pnpm legacy:extract
```

```bash
pnpm legacy:import
```

```bash
pnpm legacy:import -- --apply
```

A simulação mostra o que seria criado/ignorado e bloqueia a aplicação se houver problemas de validação.

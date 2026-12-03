# Design system

Identidade sóbria e institucional, sem aparência de template: superfícies claras, verde institucional como cor dominante, dourado como acento pontual. Sem gradientes chamativos, glassmorphism ou cantos excessivamente arredondados.

## Cores

| Token | Hex | Uso |
| --- | --- | --- |
| `brand-green-800` / `primary` | `#103D2D` | Cabeçalhos de seção, botões primários, rodapé |
| `brand-green-700` / `ring` | `#196747` | Links, foco, ícones, gráficos |
| `brand-green-900` | `#0B2C20` | Barra lateral do painel |
| `brand-green-100` / `-50` | `#E4EFE8` / `#F0F6F2` | Fundos de destaque e estados ativos |
| `gold-500` | `#C5A052` | Acento (selos, chamadas, destaques) — **não usar para texto pequeno sobre branco** |
| `gold-600` | `#A8853A` | Texto dourado em fundo claro (tamanhos grandes) |
| `gold-100` | `#F5ECD8` | Avisos informativos |
| `background` | `#F7F8F5` | Fundo da aplicação |
| `foreground` | `#18231E` | Texto |
| `card` | `#FFFFFF` | Cartões e painéis |

Contraste: `#18231E`/`#F7F8F5` ≈ 15:1; branco/`#103D2D` ≈ 12:1; branco/`#196747` ≈ 6,8:1; `gold-600` sobre branco ≈ 3,5:1 (somente texto grande) — todos AA. Texto marrom `#5C4415` é usado sobre `gold-100`.

## Tipografia

- Títulos: **Manrope** (`font-heading`), pesos 600–800.
- Texto: **Inter** (`font-sans`), 16 px base.
- Fontes carregadas por `next/font` (auto-hospedadas, sem requisições a terceiros).

## Espaçamento, raio e elevação

- Contêiner `container-page` (máx. 1200 px, padding responsivo).
- Raio base 8 px (`--radius: .5rem`); cartões com borda de 1 px e sombra mínima.
- Botões: altura 40 px (padrão), 48 px (grande) — alvos de toque ≥ 40 px.

## Componentes

shadcn/ui (Radix) em `src/components/ui`, com variantes adicionais de botão `gold` e `whatsapp`. Componentes do produto:

- `shared/`: `EmptyState`, `FormField`/`FormAlert` (rótulo, descrição e erro ligados por `aria-describedby`), `PaginationNav` (links, funciona sem JS), `Markdown` (renderizador seguro), `WhatsAppButton`.
- `course/`: `CourseCard`, `CourseCover` (capa tipográfica quando não há imagem), `PriceBlock`, `CatalogFilters`, `CourseView` (compartilhado pelo site e pela prévia do painel).
- `admin/`: `AdminPage`, `Panel`, `StatusBadge`, `ConfirmAction` (confirmação com justificativa obrigatória), `SecretReveal` (dados exibidos uma única vez).

## Estados

- **Carregamento**: botões indicam a ação em andamento ("Salvando…"); páginas usam `loading`/skeleton quando aplicável.
- **Vazio**: `EmptyState` com orientação e ação.
- **Erro**: mensagens amigáveis e genéricas; `error.tsx` e `not-found.tsx` próprios.
- **Sucesso**: toasts (sonner) discretos.

## Acessibilidade

WCAG 2.1 AA: navegação por teclado, foco visível (anel verde), "Pular para o conteúdo", landmarks, `aria-current` na navegação, tabelas com cabeçalhos, gráficos com tabela alternativa para leitores de tela, `prefers-reduced-motion` respeitado, `lang="pt-BR"`.

## Gráficos

Recharts com série única em `#196747`, barras finas com cantos de 4 px, grade discreta, tooltip, sem legenda para série única e tabela equivalente oculta para leitores de tela.

## Conteúdo

- Sem depoimentos, números, avaliações ou contadores inventados. Depoimentos só aparecem quando cadastrados e publicados pelo admin.
- Sem menção a reconhecimento do MEC; os cursos são apresentados como **cursos livres**.

## Imagens

Imagens do site antigo **não foram migradas** (aguardam autorização). Foram usadas fotografias com a [Licença Unsplash](https://unsplash.com/license) (uso comercial permitido, sem atribuição obrigatória — creditadas aqui por boa prática):

| Arquivo | Origem |
| --- | --- |
| `public/images/hero-sala-de-aula.jpg` | Unsplash, foto `photo-1571260899304-425eee4c7efc` |
| `public/images/sobre-treinamento.jpg` | Unsplash, foto `photo-1524178232363-1fb2b075b655` |
| `public/images/categoria-administrativo-saude.jpg` | Unsplash, foto `photo-1552664730-d307ca884978` |
| `public/images/categoria-operacional-comercio.jpg` | Unsplash, foto `photo-1586528116311-ad8dd3c8310d` |
| `public/images/auth-estudantes.jpg` | Unsplash, foto `photo-1522202176988-66273c2fd55f` |

Substitua por fotos próprias da instituição quando disponíveis (painel → Configurações → Página inicial / Categorias).

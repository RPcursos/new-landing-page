import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, Panel } from "@/components/admin/admin-page";
import { SettingsSection, type FieldDef } from "@/components/admin/settings-section";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth/dal";
import { mergeSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";
import type { SettingsKey } from "@/lib/validation/admin";

export const metadata: Metadata = { title: "Configurações" };

const SECTIONS: { key: SettingsKey; title: string; description?: string; fields: FieldDef[] }[] = [
  {
    key: "company",
    title: "Empresa",
    fields: [
      { name: "name", label: "Nome da instituição", type: "text" },
      { name: "cnpj", label: "CNPJ", type: "text" },
      { name: "president_name", label: "Responsável / Presidente", type: "text" },
      { name: "address", label: "Endereço", type: "text", description: "Deixe vazio se não quiser exibir." },
      { name: "logo_url", label: "Logo", type: "image", target: "logo", description: "PNG/WebP até 1 MB, fundo transparente." },
      { name: "favicon_url", label: "Favicon", type: "image", target: "favicon", description: "PNG quadrado (512×512) ou .ico." },
    ],
  },
  {
    key: "contact",
    title: "Contato e redes sociais",
    description: "O número do WhatsApp é usado em todos os botões do site.",
    fields: [
      { name: "whatsapp", label: "WhatsApp (formato internacional, só números)", type: "text", description: "Ex.: 5594981084394" },
      { name: "whatsapp_display", label: "WhatsApp (como exibir)", type: "text", description: "Ex.: (94) 98108-4394" },
      { name: "email", label: "E-mail de contato", type: "text" },
      { name: "instagram_url", label: "Instagram (URL)", type: "text" },
      { name: "facebook_url", label: "Facebook (URL)", type: "text" },
      { name: "business_hours", label: "Horário de atendimento", type: "text" },
    ],
  },
  {
    key: "home",
    title: "Página inicial",
    fields: [
      { name: "hero_eyebrow", label: "Chamada acima do título", type: "text" },
      { name: "hero_title", label: "Título principal", type: "text" },
      { name: "hero_subtitle", label: "Subtítulo", type: "textarea", rows: 2 },
      { name: "hero_image_url", label: "Imagem do topo", type: "image", target: "hero", description: "Vazio = imagem padrão." },
      { name: "benefits", label: "Benefícios", type: "list" },
      { name: "steps", label: "Como funciona a matrícula (etapas)", type: "list" },
      { name: "about_title", label: "Título — sobre", type: "text" },
      { name: "about_text", label: "Texto — sobre", type: "textarea", rows: 6 },
      { name: "final_cta_title", label: "Chamada final — título", type: "text" },
      { name: "final_cta_text", label: "Chamada final — texto", type: "textarea", rows: 2 },
    ],
  },
  {
    key: "certificate",
    title: "Certificados",
    description: "Alterações valem para novos certificados. Certificados já emitidos mantêm os dados da emissão.",
    fields: [
      { name: "responsible_name", label: "Nome do responsável", type: "text" },
      { name: "responsible_role", label: "Cargo do responsável", type: "text" },
      { name: "body_text", label: "Texto do certificado", type: "text", description: "Ex.: concluiu o curso livre de qualificação profissional" },
      { name: "legal_notice", label: "Observação legal", type: "textarea", rows: 2, description: "Revise com a assessoria jurídica." },
      { name: "info_text", label: "Texto informativo (página de certificados)", type: "textarea", rows: 3 },
    ],
  },
  {
    key: "certificate_validation",
    title: "Validação pública",
    fields: [{ name: "show_full_name", label: "Exibir o nome completo do titular na validação", type: "checkbox", description: "Desmarcado: exibe somente iniciais dos sobrenomes." }],
  },
  {
    key: "payment",
    title: "Pagamento (PIX)",
    description: "Exibido ao aluno depois que ele faz o pedido de matrícula. Sem chave PIX, o aluno é orientado a combinar o pagamento pelo WhatsApp.",
    fields: [
      { name: "pix_key", label: "Chave PIX", type: "text", description: "CNPJ, e-mail, telefone ou chave aleatória." },
      { name: "pix_holder", label: "Nome do recebedor", type: "text", description: "Como aparece no app do banco ao pagar." },
      { name: "instructions", label: "Instruções de pagamento", type: "textarea", rows: 3 },
    ],
  },
  {
    key: "seo",
    title: "SEO",
    fields: [
      { name: "title", label: "Título do site", type: "text" },
      { name: "description", label: "Descrição", type: "textarea", rows: 2 },
      { name: "og_image_url", label: "Imagem de compartilhamento", type: "image", target: "og", description: "1200×630 px." },
    ],
  },
  { key: "footer", title: "Rodapé", fields: [{ name: "text", label: "Texto do rodapé", type: "textarea", rows: 2 }] },
];

export default async function SettingsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("site_settings").select("key, value");
  const settings = mergeSettings(data ?? []) as unknown as Record<string, Record<string, unknown>>;
  return (
    <AdminPage
      title="Configurações do site"
      actions={
        <>
          <Button asChild variant="outline" size="sm"><Link href="/admin/configuracoes/faq">Perguntas frequentes</Link></Button>
          <Button asChild variant="outline" size="sm"><Link href="/admin/configuracoes/depoimentos">Depoimentos</Link></Button>
          <Button asChild variant="outline" size="sm"><Link href="/admin/configuracoes/documentos">Termos e privacidade</Link></Button>
        </>
      }
    >
      <nav aria-label="Seções" className="mb-6 flex flex-wrap gap-2 text-sm">
        {SECTIONS.map((s) => <a key={s.key} href={`#${s.key}`} className="rounded-full border bg-white px-3 py-1 hover:bg-muted">{s.title}</a>)}
      </nav>
      <div className="space-y-6">
        {SECTIONS.map((s) => (
          <div key={s.key} id={s.key} className="scroll-mt-20">
            <Panel title={s.title} description={s.description}>
              <SettingsSection section={s.key} fields={s.fields} initial={(settings[s.key] ?? {}) as Record<string, string | boolean | null>} />
            </Panel>
          </div>
        ))}
      </div>
    </AdminPage>
  );
}

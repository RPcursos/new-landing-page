import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { WhatsAppFloat } from "@/components/site/whatsapp-float";
import { getCurrentPromotions } from "@/lib/data/courses";
import { formatCents } from "@/lib/format";
import { getSiteSettings } from "@/lib/settings";

export const revalidate = 300;

async function promoBannerText(): Promise<string | null> {
  try {
    const promos = await getCurrentPromotions();
    const featured = promos.find((p) => p.is_featured);
    if (!featured) return null;
    if (featured.kind === "certificate_combo" && featured.combo_quantity && featured.combo_price_cents) {
      return `${featured.title}: ${featured.combo_quantity} certificados por ${formatCents(featured.combo_price_cents)}`;
    }
    return featured.title;
  } catch {
    return null;
  }
}

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const [settings, banner] = await Promise.all([getSiteSettings(), promoBannerText()]);
  return (
    <>
      <SiteHeader settings={settings} promoBanner={banner} />
      <main id="conteudo" className="flex-1">
        {children}
      </main>
      <SiteFooter settings={settings} />
      <WhatsAppFloat phone={settings.contact.whatsapp} />
    </>
  );
}

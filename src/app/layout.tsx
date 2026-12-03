import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { siteNoIndex, siteUrl } from "@/lib/env";
import { getSiteSettings } from "@/lib/settings";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"], display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return {
    metadataBase: new URL(siteUrl),
    ...(siteNoIndex ? { robots: { index: false, follow: false } } : {}),
    title: { default: settings.seo.title, template: `%s | ${settings.company.name}` },
    description: settings.seo.description,
    applicationName: settings.company.name,
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: settings.company.name,
      title: settings.seo.title,
      description: settings.seo.description,
      images: settings.seo.og_image_url ? [settings.seo.og_image_url] : ["/images/hero-sala-de-aula.jpg"],
    },
    icons: settings.company.favicon_url ? { icon: settings.company.favicon_url } : undefined,
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#103D2D",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${manrope.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <TooltipProvider>{children}</TooltipProvider>
        <Toaster richColors position="top-center" closeButton />
      </body>
    </html>
  );
}

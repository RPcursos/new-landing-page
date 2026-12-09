import "server-only";
import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/public";

export type Benefit = { title: string; text: string };

export type SiteSettings = {
  company: { name: string; cnpj: string | null; president_name: string | null; address: string | null; logo_url: string | null; favicon_url: string | null };
  contact: { whatsapp: string; whatsapp_display: string | null; email: string | null; instagram_url: string | null; facebook_url: string | null; business_hours: string | null };
  home: {
    hero_eyebrow: string | null;
    hero_title: string;
    hero_subtitle: string;
    hero_image_url: string | null;
    benefits: Benefit[];
    steps: Benefit[];
    about_title: string;
    about_text: string;
    final_cta_title: string;
    final_cta_text: string;
  };
  certificate: { responsible_name: string | null; responsible_role: string | null; body_text: string | null; info_text: string | null; legal_notice: string | null };
  certificate_validation: { show_full_name: boolean };
  payment: { pix_key: string | null; pix_holder: string | null; instructions: string | null };
  seo: { title: string; description: string; og_image_url: string | null };
  footer: { text: string | null };
  legal: { terms_version: string; privacy_version: string };
};

export const DEFAULT_SETTINGS: SiteSettings = {
  company: { name: "RP Cursos e Treinamentos", cnpj: null, president_name: null, address: null, logo_url: null, favicon_url: null },
  contact: { whatsapp: "5594981084394", whatsapp_display: null, email: null, instagram_url: null, facebook_url: null, business_hours: null },
  home: {
    hero_eyebrow: null,
    hero_title: "Conhecimento que transforma o seu futuro profissional.",
    hero_subtitle: "Encontre cursos e treinamentos para desenvolver suas habilidades e conquistar novas oportunidades.",
    hero_image_url: null,
    benefits: [],
    steps: [],
    about_title: "Sobre nós",
    about_text: "",
    final_cta_title: "Fale com a nossa equipe",
    final_cta_text: "",
  },
  certificate: { responsible_name: null, responsible_role: null, body_text: null, info_text: null, legal_notice: null },
  certificate_validation: { show_full_name: true },
  payment: { pix_key: null, pix_holder: null, instructions: null },
  seo: { title: "RP Cursos e Treinamentos", description: "Cursos livres de qualificação profissional.", og_image_url: null },
  footer: { text: null },
  legal: { terms_version: "", privacy_version: "" },
};

export const SETTINGS_KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof SiteSettings)[];

/** Mescla valores do banco com padrões (chaves ausentes não quebram a página). */
export function mergeSettings(rows: { key: string; value: unknown }[]): SiteSettings {
  const out = structuredClone(DEFAULT_SETTINGS) as Record<string, Record<string, unknown>>;
  for (const row of rows) {
    if (row.key in out && row.value && typeof row.value === "object" && !Array.isArray(row.value)) {
      out[row.key] = { ...out[row.key], ...(row.value as Record<string, unknown>) };
    }
  }
  return out as unknown as SiteSettings;
}

export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  try {
    const { data, error } = await createPublicClient().from("site_settings").select("key, value");
    if (error) throw error;
    return mergeSettings(data ?? []);
  } catch (err) {
    console.error("Falha ao carregar configurações", err);
    return DEFAULT_SETTINGS;
  }
});

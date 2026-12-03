import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const statics = ["", "/cursos", "/promocoes", "/sobre", "/certificados", "/validar-certificado", "/contato", "/termos", "/privacidade"].map((p) => ({
    url: `${siteUrl}${p}`,
    changeFrequency: "weekly" as const,
    priority: p === "" ? 1 : 0.7,
  }));
  try {
    const { data } = await createPublicClient().from("courses").select("slug, updated_at").eq("status", "published");
    return [
      ...statics,
      ...(data ?? []).map((c) => ({ url: `${siteUrl}/cursos/${c.slug}`, lastModified: c.updated_at, changeFrequency: "monthly" as const, priority: 0.8 })),
    ];
  } catch {
    return statics;
  }
}

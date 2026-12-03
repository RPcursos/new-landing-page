import type { MetadataRoute } from "next";
import { siteNoIndex, siteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  if (siteNoIndex) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/aluno", "/admin", "/primeiro-acesso", "/convite", "/auth", "/api", "/login", "/cadastro", "/recuperar-senha", "/redefinir-senha"] }],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}

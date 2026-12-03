import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/aluno", "/admin", "/primeiro-acesso", "/convite", "/auth", "/api", "/login", "/cadastro", "/recuperar-senha", "/redefinir-senha"] }],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}

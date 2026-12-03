import { GraduationCap } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Capa do curso. Sem imagem cadastrada, exibe uma capa tipográfica da marca
 * (não reutiliza imagens do site antigo, cuja autorização de uso está pendente).
 */
export function CourseCover({
  title,
  imageUrl,
  categoryName,
  className,
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
  priority = false,
}: {
  title: string;
  imageUrl: string | null;
  categoryName?: string | null;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  if (imageUrl) {
    return (
      <div className={cn("relative aspect-[16/9] overflow-hidden bg-muted", className)}>
        <Image src={imageUrl} alt="" fill sizes={sizes} className="object-cover" priority={priority} />
      </div>
    );
  }
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative flex aspect-[16/9] flex-col justify-between overflow-hidden bg-brand-green-800 p-4 text-white",
        className,
      )}
    >
      <svg className="absolute inset-0 h-full w-full opacity-[0.07]" aria-hidden="true">
        <defs>
          <pattern id="rp-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M24 0H0V24" fill="none" stroke="white" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#rp-grid)" />
      </svg>
      <div className="relative flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-gold-500">
        <GraduationCap className="size-4" />
        <span className="line-clamp-1">{categoryName ?? "RP Cursos"}</span>
      </div>
      <p className="relative line-clamp-2 font-heading text-lg font-bold leading-snug">{title}</p>
      <div className="absolute right-0 bottom-0 h-1 w-1/3 bg-gold-500" />
    </div>
  );
}

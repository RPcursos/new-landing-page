import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** Emblema oficial (Configurações → logo) ao lado do nome; sem logo cadastrada, usa o monograma "RP". */
export function Logo({
  name,
  logoUrl,
  inverted = false,
  className,
}: {
  name: string;
  logoUrl?: string | null;
  inverted?: boolean;
  className?: string;
}) {
  return (
    <Link
      href="/"
      className={cn("flex items-center gap-2.5 rounded-sm", className)}
      aria-label={`${name} — página inicial`}
    >
      {logoUrl ? (
        <Image
          src={logoUrl}
          alt=""
          width={48}
          height={48}
          className="size-11 shrink-0 object-contain"
          priority
        />
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            "flex size-10 items-center justify-center rounded-md font-heading text-lg font-extrabold",
            inverted
              ? "bg-white text-brand-green-800"
              : "bg-brand-green-800 text-white",
          )}
        >
          RP
        </span>
      )}
      <span className="flex flex-col leading-tight">
        <span
          className={cn(
            "font-heading text-[15px] font-bold",
            inverted ? "text-white" : "text-brand-green-800",
          )}
        >
          RP Cursos
        </span>
        <span
          className={cn(
            "text-[11px] font-medium uppercase tracking-wider",
            inverted ? "text-gold-500" : "text-gold-600",
          )}
        >
          e Treinamentos
        </span>
      </span>
    </Link>
  );
}

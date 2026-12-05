import { Badge } from "@/components/ui/badge";
import { formatCents } from "@/lib/format";
import { certificatePrice, coursePrice, type CoursePricingInput } from "@/lib/pricing";
import { cn } from "@/lib/utils";

/** Preço do curso + preço do certificado, com promoção e desconto calculado. */
export function PriceBlock({ course, size = "sm", className }: { course: CoursePricingInput; size?: "sm" | "lg"; className?: string }) {
  const cp = coursePrice(course);
  const cert = certificatePrice(course);
  const big = size === "lg";
  return (
    <div className={cn("space-y-2", className)}>
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Curso</p>
        {course.pricing_type === "free" ? (
          <p className={cn("font-heading font-bold text-brand-green-700", big ? "text-3xl" : "text-lg")}>Gratuito</p>
        ) : course.pricing_type === "on_request" ? (
          <p className={cn("font-heading font-bold", big ? "text-2xl" : "text-base")}>Sob consulta</p>
        ) : (
          <div className="flex flex-wrap items-baseline gap-x-2">
            {cp.discountPercent ? (
              <span className="text-sm text-muted-foreground line-through" aria-label={`Preço original ${formatCents(cp.original)}`}>
                {formatCents(cp.original)}
              </span>
            ) : null}
            <span className={cn("font-heading font-bold", big ? "text-3xl" : "text-lg")}>{formatCents(cp.current)}</span>
            {cp.discountPercent ? <Badge className="bg-gold-500 text-[#18231e]">-{cp.discountPercent}%</Badge> : null}
          </div>
        )}
      </div>
      {cert ? (
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {course.pricing_type !== "free"
              ? "Certificado (cobrado à parte)"
              : course.self_enrollment_enabled !== false
                ? "Certificado (opcional, cobrado à parte)"
                : "Taxa do certificado"}
          </p>
          <div className="flex flex-wrap items-baseline gap-x-2">
            {cert.discountPercent ? (
              <span className="text-sm text-muted-foreground line-through" aria-label={`Preço original ${formatCents(cert.original)}`}>
                {formatCents(cert.original)}
              </span>
            ) : null}
            <span className={cn("font-semibold", big ? "text-xl" : "text-base")}>{formatCents(cert.current)}</span>
            {cert.discountPercent ? <Badge className="bg-gold-500 text-[#18231e]">-{cert.discountPercent}%</Badge> : null}
          </div>
        </div>
      ) : course.certificate_available ? (
        <p className="text-sm text-muted-foreground">Certificado incluso</p>
      ) : null}
    </div>
  );
}

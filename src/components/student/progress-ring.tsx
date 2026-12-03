import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export function CourseProgress({ value, className, label = "Progresso" }: { value: number; className?: string; label?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(Number(value))));
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums">{v}%</span>
      </div>
      <Progress value={v} aria-label={`${label}: ${v}%`} className="h-2 [&>[data-slot=progress-indicator]]:bg-brand-green-700" />
    </div>
  );
}

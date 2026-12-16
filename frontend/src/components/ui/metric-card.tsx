import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const toneClass = {
  default: "bg-primary-soft text-primary",
  danger: "bg-danger-soft text-danger",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
} as const;

const badgeClass = {
  default: "bg-primary-soft text-primary",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
} as const;

export function MetricCard({
  label,
  value,
  icon: Icon,
  tone = "default",
  hint,
  badge,
  compact = false,
}: {
  label: string;
  value: number | string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "default" | "danger" | "success" | "warning";
  wash?: string;
  hint?: string;
  badge?: string;
  compact?: boolean;
}) {
  return (
    <Card className={cn("flex h-full flex-col justify-between", compact ? "gap-2 p-3.5" : "min-h-[112px] gap-3 p-4")}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[12px] font-medium text-muted">{label}</p>
        <span className={cn("inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md", toneClass[tone])}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="flex items-end justify-between gap-2">
        <p className={cn("font-semibold leading-none tracking-tight tabular-nums", compact ? "text-[22px]" : "text-[28px]", tone === "danger" ? "text-danger" : "text-foreground")}>
          {value}
        </p>
        <div className="flex min-w-0 flex-col items-end gap-1">
          {badge ? <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", badgeClass[tone])}>{badge}</span> : null}
          {hint ? <span className={cn("max-w-full truncate text-[11px] tabular-nums", tone === "success" ? "font-medium text-success" : "text-muted")}>{hint}</span> : null}
        </div>
      </div>
    </Card>
  );
}

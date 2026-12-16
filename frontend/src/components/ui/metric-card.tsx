import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const washes = {
  lavender: "wash-lavender",
  mint: "wash-mint",
  sky: "wash-sky",
  peach: "wash-peach",
} as const;

const badgeClass = {
  lavender: "bg-[#EEF2FF] text-[#3730A3] dark:bg-[#27254A] dark:text-[#C7D2FE]",
  mint: "bg-[#ECFDF5] text-[#065F46] dark:bg-[#163024] dark:text-[#86EFAC]",
  sky: "bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#1E3A5F] dark:text-[#BFDBFE]",
  peach: "bg-[#FEF2F2] text-[#B91C1C] dark:bg-[#3F1D1D] dark:text-[#FCA5A5]",
} as const;

export function MetricCard({
  label,
  value,
  icon: Icon,
  tone = "default",
  wash,
  hint,
  badge,
}: {
  label: string;
  value: number | string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "default" | "danger" | "success" | "warning";
  wash?: keyof typeof washes;
  hint?: string;
  badge?: string;
}) {
  const toneClass = {
    default: "text-primary",
    danger: "text-danger",
    success: "text-success",
    warning: "text-warning",
  }[tone];

  return (
    <Card className={cn("flex flex-col gap-2 p-4", wash && washes[wash])}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-muted">{label}</p>
        <div className="flex items-center gap-2">
          {badge ? <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", wash ? badgeClass[wash] : "bg-secondary text-muted")}>{badge}</span> : null}
          <Icon className={cn("h-4 w-4", toneClass)} />
        </div>
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <p className={cn("text-2xl font-semibold tabular-nums", tone === "danger" ? "text-danger" : "text-foreground")}>{value}</p>
        {hint ? <span className={cn("text-[11px] tabular-nums", tone === "success" ? "font-medium text-success" : "text-muted")}>{hint}</span> : null}
      </div>
    </Card>
  );
}

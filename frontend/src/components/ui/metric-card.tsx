import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function MetricCard({
  label,
  value,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: number | string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "default" | "danger" | "success" | "warning";
}) {
  const toneClass = {
    default: "text-primary",
    danger: "text-danger",
    success: "text-success",
    warning: "text-warning",
  }[tone];

  return (
    <Card className="px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[12px] text-muted">{label}</p>
          <p className="mt-1 text-xl font-semibold">{value}</p>
        </div>
        <Icon className={cn("h-4 w-4", toneClass)} />
      </div>
    </Card>
  );
}

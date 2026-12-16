import { cn } from "@/lib/utils";

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  const width = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-[4px] bg-secondary", className)} aria-valuenow={width} aria-valuemin={0} aria-valuemax={100} role="progressbar">
      <div className="h-full rounded-[4px] bg-primary" style={{ width: `${width}%` }} />
    </div>
  );
}

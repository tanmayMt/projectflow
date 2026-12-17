import { statusLabel } from "@/lib/utils";

type SeriesItem = { label: string; count: number; color: string };

const statusColors: Record<string, string> = {
  TODO: "var(--primary)",
  IN_PROGRESS: "var(--warning-dot)",
  UNDER_REVIEW: "#3730A3",
  COMPLETED: "var(--success-dot)",
};

const priorityColors: Record<string, string> = {
  LOW: "#94A3B8",
  MEDIUM: "var(--warning-dot)",
  HIGH: "var(--primary)",
  URGENT: "var(--danger-dot)",
};

const priorityLabel: Record<string, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

function niceMax(value: number) {
  if (value <= 4) return 4;
  if (value <= 8) return 8;
  if (value <= 12) return 12;
  if (value <= 16) return 16;
  return Math.ceil(value / 4) * 4;
}

function weekLabel(value: string) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function monthLabel(value: string) {
  return value.replace(/\s+\d{4}$/, "");
}

function BarChartSvg({
  items,
  ariaLabel,
  compact = false,
}: {
  items: SeriesItem[];
  ariaLabel: string;
  compact?: boolean;
}) {
  const width = compact ? 380 : 460;
  const height = compact ? 140 : 190;
  const left = compact ? 28 : 36;
  const right = compact ? 16 : 16;
  const top = compact ? 18 : 24;
  const bottom = compact ? 32 : 26;
  const plotHeight = height - top - bottom;
  const max = niceMax(Math.max(0, ...items.map((item) => item.count)));
  const ticks = [max, Math.round(max * 0.75), Math.round(max * 0.5), Math.round(max * 0.25), 0];
  const slot = items.length ? (width - left - right) / items.length : 0;
  const barWidth = Math.min(compact ? 52 : 60, Math.max(18, slot * 0.55));

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label={ariaLabel}>
      {ticks.map((tick, index) => {
        const y = top + (plotHeight * index) / (ticks.length - 1);
        return (
          <g key={`${tick}-${index}`}>
            <line
              x1={left}
              y1={y}
              x2={width - right}
              y2={y}
              stroke={index === ticks.length - 1 ? "var(--border-strong)" : "var(--border)"}
              strokeDasharray={index === ticks.length - 1 ? undefined : "3 3"}
            />
            <text x={left - 8} y={y + 4} textAnchor="end" fontSize="10" fill="var(--muted)">
              {tick}
            </text>
          </g>
        );
      })}
      {items.map((item, index) => {
        const x = left + slot * index + (slot - barWidth) / 2;
        const barHeight = item.count === 0 ? 4 : Math.max(8, (item.count / max) * plotHeight);
        const y = top + plotHeight - barHeight;
        return (
          <g key={item.label}>
            <rect x={x} y={y} width={barWidth} height={barHeight} rx={item.count === 0 ? 2 : 6} fill={item.count === 0 ? "var(--border)" : item.color} />
            {item.count > 0 ? (
              <text x={x + barWidth / 2} y={Math.max(12, y - 6)} textAnchor="middle" fontSize={compact ? 10 : 11} fontWeight="600" fill="var(--foreground)">
                {item.count}
              </text>
            ) : null}
            <text x={x + barWidth / 2} y={height - 8} textAnchor="middle" fontSize={compact ? 10 : 11} fill="var(--muted)">
              {item.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function ReportCharts({ data }: { data: any }) {
  const statusItems = (data.taskStatus ?? []).map((row: { status: string; count: number }) => ({
    label: statusLabel[row.status] ?? row.status,
    count: row.count,
    color: statusColors[row.status] ?? "var(--primary)",
  }));
  const priorityItems = (data.priorityDistribution ?? []).map((row: { priority: string; count: number }) => ({
    label: priorityLabel[row.priority] ?? row.priority,
    count: row.count,
    color: priorityColors[row.priority] ?? "var(--primary)",
  }));
  const weeklyItems = (data.weekly ?? []).map((row: { label: string; completed: number }) => ({
    label: weekLabel(row.label),
    count: row.completed,
    color: "var(--primary)",
  }));
  const monthlyItems = (data.monthly ?? []).map((row: { label: string; completed: number }) => ({
    label: monthLabel(row.label),
    count: row.completed,
    color: "var(--success-dot)",
  }));
  const totalTasks = statusItems.reduce((sum: number, item: SeriesItem) => sum + item.count, 0);
  const urgent = priorityItems.find((item: SeriesItem) => item.label === "Urgent")?.count ?? 0;

  return (
    <>
      <section aria-label="Status and Priority Charts" className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Task Status Breakdown</h2>
              <p className="mt-0.5 text-xs text-muted">Current workflow distribution across {totalTasks} tasks</p>
            </div>
            <span className="rounded-md bg-secondary px-2 py-1 text-[11px] font-medium tabular-nums text-muted">Total: {totalTasks}</span>
          </div>
          <BarChartSvg items={statusItems} ariaLabel={`Task status bar chart: ${statusItems.map((item: SeriesItem) => `${item.label} ${item.count}`).join(", ")}`} />
        </div>
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Priority Distribution</h2>
              <p className="mt-0.5 text-xs text-muted">Urgency mix across active deliverables</p>
            </div>
            <span className="rounded-md bg-primary-soft px-2 py-1 text-[11px] font-medium tabular-nums text-primary">{urgent} Urgent</span>
          </div>
          <BarChartSvg items={priorityItems} ariaLabel={`Priority distribution chart: ${priorityItems.map((item: SeriesItem) => `${item.label} ${item.count}`).join(", ")}`} />
        </div>
      </section>
      <section aria-label="Completion Velocity" className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Weekly & Monthly Completion</h2>
            <p className="mt-0.5 text-xs text-muted">Tasks closed per week vs. monthly throughput</p>
          </div>
          <div className="flex items-center gap-4 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-primary" />
              <span>Weekly Completed</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--success-dot)]" />
              <span>Monthly Completed</span>
            </span>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-muted">Weekly Throughput (Last {weeklyItems.length} Weeks)</span>
            <BarChartSvg compact items={weeklyItems} ariaLabel={`Weekly completion: ${weeklyItems.map((item: SeriesItem) => `${item.label} ${item.count}`).join(", ")}`} />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-muted">Monthly Throughput (Last {monthlyItems.length} Months)</span>
            <BarChartSvg compact items={monthlyItems} ariaLabel={`Monthly completion: ${monthlyItems.map((item: SeriesItem) => `${item.label} ${item.count}`).join(", ")}`} />
          </div>
        </div>
      </section>
    </>
  );
}

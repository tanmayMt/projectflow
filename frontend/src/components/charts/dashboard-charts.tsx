import { memo } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const STATUS_COLORS: Record<string, string> = {
  "To Do": "var(--chart-todo)",
  "In Progress": "var(--chart-progress)",
  "Under Review": "var(--chart-review)",
  Completed: "var(--chart-done)",
};

const FALLBACK_COLORS = ["var(--chart-todo)", "var(--chart-progress)", "var(--chart-review)", "var(--chart-done)"];

function colorFor(name: string, index: number) {
  return STATUS_COLORS[name] ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length];
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number; payload?: { name?: string } }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const title = label || item.payload?.name || item.name;
  return (
    <div className="rounded-lg border border-border bg-card px-2.5 py-2 text-xs shadow-[var(--shadow-card)]">
      <p className="font-medium text-foreground">{title}</p>
      <p className="mt-0.5 tabular-nums text-muted">{item.value ?? 0}</p>
    </div>
  );
}

function DashboardCharts({
  statusDistribution,
  weeklyCompletion,
}: {
  statusDistribution: { name: string; value: number }[];
  weeklyCompletion: { label: string; completed: number }[];
}) {
  const total = statusDistribution.reduce((sum, item) => sum + item.value, 0);
  const completed = weeklyCompletion.reduce((sum, item) => sum + item.completed, 0);

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Card className="min-w-0 lg:col-span-5">
        <CardHeader className="flex-row items-center justify-between gap-3">
          <CardTitle>Task status distribution</CardTitle>
          <span className="text-[11px] tabular-nums text-muted">{total} total</span>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative h-44 w-44 shrink-0" role="img" aria-label={`Task status distribution, ${total} total tasks`}>
            <ResponsiveContainer>
              <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                <Pie data={statusDistribution} dataKey="value" nameKey="name" innerRadius={58} outerRadius={78} paddingAngle={1} stroke="none">
                  {statusDistribution.map((item, index) => (
                    <Cell key={item.name} fill={colorFor(item.name, index)} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[28px] font-semibold leading-none tabular-nums">{total}</span>
              <span className="mt-1 text-[11px] font-medium text-muted">Total Tasks</span>
            </div>
          </div>
          <div className="grid w-full gap-2.5 text-xs sm:max-w-[190px]">
            {statusDistribution.map((item, index) => {
              const share = total ? Math.round((item.value / total) * 100) : 0;
              return (
                <div key={item.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <span className="flex min-w-0 items-center gap-1.5 text-muted">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorFor(item.name, index) }} />
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-foreground">
                    {item.value}
                    <span className="ml-1 font-medium text-muted">{share}%</span>
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
      <Card className="min-w-0 lg:col-span-7">
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle>Weekly task completion</CardTitle>
            <p className="mt-0.5 text-[11px] text-muted">Tasks closed per day</p>
          </div>
          <span className="shrink-0 text-xs font-medium tabular-nums text-muted">{completed} completed</span>
        </CardHeader>
        <CardContent className="h-52">
          <ResponsiveContainer>
            <BarChart data={weeklyCompletion} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted)" }} axisLine={false} tickLine={false} interval={0} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--muted)" }} axisLine={false} tickLine={false} width={28} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--secondary)" }} />
              <Bar dataKey="completed" name="Completed" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

export default memo(DashboardCharts);

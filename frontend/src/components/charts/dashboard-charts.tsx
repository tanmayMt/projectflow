import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const STATUS_COLORS: Record<string, string> = {
  "To Do": "var(--chart-todo)",
  "In Progress": "var(--chart-progress)",
  "Under Review": "var(--chart-review)",
  Completed: "var(--chart-done)",
};

export default function DashboardCharts({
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
      <Card className="lg:col-span-5">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Task status distribution</CardTitle>
          <span className="text-[11px] text-muted tabular-nums">{total} total</span>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-5 sm:flex-row sm:justify-center">
          <div className="relative h-36 w-36 shrink-0">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={statusDistribution} dataKey="value" nameKey="name" innerRadius={46} outerRadius={64} paddingAngle={1} stroke="none">
                  {statusDistribution.map((item, index) => (
                    <Cell key={item.name} fill={STATUS_COLORS[item.name] ?? ["var(--chart-todo)", "var(--chart-progress)", "var(--chart-review)", "var(--chart-done)"][index % 4]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-2xl font-semibold leading-none tabular-nums">{total}</span>
              <span className="mt-1 text-[11px] font-medium text-muted">Total Tasks</span>
            </div>
          </div>
          <div className="grid w-full max-w-[180px] gap-2 text-xs">
            {statusDistribution.map((item, index) => (
              <div key={item.name} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-muted">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: STATUS_COLORS[item.name] ?? ["var(--chart-todo)", "var(--chart-progress)", "var(--chart-review)", "var(--chart-done)"][index % 4] }}
                  />
                  {item.name}
                </span>
                <span className="font-semibold tabular-nums text-foreground">{item.value}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      <Card className="lg:col-span-7">
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Weekly task completion</CardTitle>
            <p className="mt-0.5 text-[11px] text-muted">Tasks closed per day</p>
          </div>
          <span className="text-xs font-medium tabular-nums text-muted">{completed} completed</span>
        </CardHeader>
        <CardContent className="h-44">
          <ResponsiveContainer>
            <BarChart data={weeklyCompletion}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
              <Tooltip />
              <Bar dataKey="completed" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const STATUS_COLORS: Record<string, string> = {
  "To Do": "#9CA3AF",
  "In Progress": "#2563EB",
  "Under Review": "#7C3AED",
  Completed: "#16A34A",
};

export default function DashboardCharts({
  statusDistribution,
  weeklyCompletion,
}: {
  statusDistribution: { name: string; value: number }[];
  weeklyCompletion: { label: string; completed: number }[];
}) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Task status distribution</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer>
            <PieChart>
              <Pie data={statusDistribution} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84}>
                {statusDistribution.map((item, index) => (
                  <Cell key={item.name} fill={STATUS_COLORS[item.name] ?? ["#9CA3AF", "#2563EB", "#7C3AED", "#16A34A"][index % 4]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-2 flex flex-wrap gap-3 text-[12px] text-muted">
            {statusDistribution.map((item, index) => (
              <span key={item.name} className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full" style={{ background: STATUS_COLORS[item.name] ?? ["#9CA3AF", "#2563EB", "#7C3AED", "#16A34A"][index % 4] }} />
                {item.name}: {item.value}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Weekly task completion</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer>
            <BarChart data={weeklyCompletion}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="completed" fill="#2563EB" radius={4} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

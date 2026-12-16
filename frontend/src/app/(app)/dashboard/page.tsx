import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, CheckCircle2, ClipboardList, FolderKanban, ListTodo } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar } from "@/components/ui/filter-bar";
import { MetricCard } from "@/components/ui/metric-card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { useApi } from "@/hooks/use-api";
import { formatDate } from "@/lib/utils";

const STATUS_COLORS: Record<string, string> = {
  "To Do": "#9CA3AF",
  "In Progress": "#2563EB",
  "Under Review": "#7C3AED",
  Completed: "#16A34A",
  TODO: "#9CA3AF",
  IN_PROGRESS: "#2563EB",
  UNDER_REVIEW: "#7C3AED",
  COMPLETED: "#16A34A",
};

type Dashboard = {
  cards: Record<string, number>;
  statusDistribution: { name: string; value: number }[];
  weeklyCompletion: { label: string; completed: number }[];
  projectProgress: { id: string; name: string; progress: number }[];
  upcomingDeadlines: { id: string; title: string; dueDate: string; taskCode: string }[];
  overdueList: { id: string; title: string; dueDate: string; taskCode: string }[];
  recentActivity: { id: string; summary: string; createdAt: string }[];
  myTasks: { id: string; title: string; status: string; taskCode: string }[];
  teamWorkload: { name: string; pending: number; completed: number }[];
};

export default function DashboardPage() {
  const { request } = useApi();
  const [data, setData] = useState<Dashboard | null>(null);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [members, setMembers] = useState<{ id: string; name: string }[]>([]);
  const [filters, setFilters] = useState({ projectId: "", memberId: "", from: "", to: "" });

  useEffect(() => {
    request<{ id: string; name: string }[]>("/api/projects?pageSize=50").then(setProjects).catch(() => undefined);
    request<{ id: string; name: string }[]>("/api/users?pageSize=50").then(setMembers).catch(() => undefined);
  }, [request]);

  useEffect(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => value && params.set(key, value));
    request<Dashboard>(`/api/dashboard?${params.toString()}`).then(setData).catch(() => setData(null));
  }, [filters, request]);

  if (!data) {
    return (
      <div className="grid gap-3 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton key={index} className="h-20" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Dashboard" description="Operational view for Suro Bharati Sangeet Kala Kendra." />
      <FilterBar>
        <NativeSelect className="w-44" value={filters.projectId} onChange={(event) => setFilters({ ...filters, projectId: event.target.value })}>
          <option value="">All projects</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect className="w-44" value={filters.memberId} onChange={(event) => setFilters({ ...filters, memberId: event.target.value })}>
          <option value="">All members</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </NativeSelect>
        <Input className="w-40" type="date" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} />
        <Input className="w-40" type="date" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} />
      </FilterBar>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="Total Projects" value={data.cards.totalProjects} icon={FolderKanban} />
        <MetricCard label="Total Tasks" value={data.cards.totalTasks} icon={ClipboardList} />
        <MetricCard label="Completed Tasks" value={data.cards.completedTasks} icon={CheckCircle2} tone="success" />
        <MetricCard label="Pending Tasks" value={data.cards.pendingTasks} icon={ListTodo} tone="warning" />
        <MetricCard label="Overdue Tasks" value={data.cards.overdueTasks} icon={AlertTriangle} tone="danger" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <MetricCard label="Active Projects" value={data.cards.activeProjects} icon={FolderKanban} />
        <MetricCard label="Under Review" value={data.cards.tasksUnderReview} icon={ClipboardList} />
        <MetricCard label="Team Members" value={data.cards.teamMembers} icon={CheckCircle2} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Task status distribution</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={data.statusDistribution} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84}>
                  {data.statusDistribution.map((item, index) => (
                    <Cell key={item.name} fill={STATUS_COLORS[item.name] ?? ["#9CA3AF", "#2563EB", "#7C3AED", "#16A34A"][index % 4]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-2 flex flex-wrap gap-3 text-[12px] text-muted">
              {data.statusDistribution.map((item, index) => (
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
              <BarChart data={data.weeklyCompletion}>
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
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Active project progress</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.projectProgress.map((project) => (
              <div key={project.id}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{project.name}</span>
                  <span className="text-muted">{project.progress}%</span>
                </div>
                <ProgressBar value={project.progress} />
              </div>
            ))}
            {!data.projectProgress.length ? <p className="text-sm text-muted">No active projects.</p> : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Team workload</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {data.teamWorkload.map((row) => (
              <div key={row.name} className="flex justify-between">
                <span>{row.name}</span>
                <span className="text-muted">
                  {row.pending} pending · {row.completed} done
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Upcoming deadlines</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {data.upcomingDeadlines.map((item) => (
              <p key={item.id}>
                {item.taskCode} · {item.title} · {formatDate(item.dueDate)}
              </p>
            ))}
            {!data.upcomingDeadlines.length ? <p className="text-muted">No upcoming deadlines.</p> : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Overdue tasks</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {data.overdueList.map((item) => (
              <p key={item.id} className="text-danger">
                {item.taskCode} · {item.title}
              </p>
            ))}
            {!data.overdueList.length ? <p className="text-muted">No overdue tasks.</p> : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recent activities</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {data.recentActivity.map((item) => (
              <p key={item.id}>{item.summary}</p>
            ))}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>My assigned tasks</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {data.myTasks.map((task) => (
            <div key={task.id} className="flex items-center justify-between gap-2">
              <span>
                {task.taskCode} · {task.title}
              </span>
              <StatusBadge status={task.status} />
            </div>
          ))}
          {!data.myTasks.length ? <p className="text-muted">You have no open assigned tasks.</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}

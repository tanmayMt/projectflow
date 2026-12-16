import { lazy, Suspense, useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardList, FolderKanban, ListTodo } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { DatePicker } from "@/components/ui/date-picker";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar } from "@/components/ui/filter-bar";
import { MetricCard } from "@/components/ui/metric-card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { useApiQuery } from "@/hooks/use-api-query";
import { formatDate } from "@/lib/utils";

const DashboardCharts = lazy(() => import("@/components/charts/dashboard-charts"));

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
  const [filters, setFilters] = useState({ projectId: "", memberId: "", from: "", to: "" });
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => value && params.set(key, value));

  const projectsQuery = useApiQuery<{ id: string; name: string }[]>(["projects", "options"], "/api/projects?pageSize=50", { staleTime: 60_000 });
  const membersQuery = useApiQuery<{ id: string; name: string }[]>(["users", "options"], "/api/users?pageSize=50", { staleTime: 60_000 });
  const dashboardQuery = useApiQuery<Dashboard>(["dashboard", filters], `/api/dashboard?${params.toString()}`);
  const data = dashboardQuery.data;
  const projects = projectsQuery.data ?? [];
  const members = membersQuery.data ?? [];

  if (!data) {
    return (
      <div className="grid gap-3 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton key={index} className="h-20" />
        ))}
      </div>
    );
  }

  const completionRate = data.cards.totalTasks ? `${((data.cards.completedTasks / data.cards.totalTasks) * 100).toFixed(1)}% rate` : "0% rate";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-border pb-3 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader title="Dashboard" description={`${data.cards.totalProjects} ${data.cards.totalProjects === 1 ? "project" : "projects"} and ${data.cards.pendingTasks} pending ${data.cards.pendingTasks === 1 ? "task" : "tasks"}.`} />
        <FilterBar className="sm:justify-end">
          <NativeSelect className="h-8 w-full text-xs sm:w-40" value={filters.projectId} onChange={(event) => setFilters({ ...filters, projectId: event.target.value })}>
            <option value="">All projects</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect className="h-8 w-full text-xs sm:w-40" value={filters.memberId} onChange={(event) => setFilters({ ...filters, memberId: event.target.value })}>
            <option value="">All members</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </NativeSelect>
          <DatePicker className="h-8 w-full text-xs sm:w-36" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} aria-label="From date" />
          <DatePicker className="h-8 w-full text-xs sm:w-36" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} aria-label="To date" />
        </FilterBar>
      </div>
      {dashboardQuery.isFetching ? <p className="text-[12px] text-muted">Updating dashboard…</p> : null}
      {dashboardQuery.isError ? <p className="text-sm text-danger">Dashboard could not be refreshed. Showing the last loaded data.</p> : null}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total Tasks" value={data.cards.totalTasks} icon={ClipboardList} wash="lavender" badge="Active" hint={`${data.cards.totalProjects} projects`} />
        <MetricCard label="Completed Tasks" value={data.cards.completedTasks} icon={CheckCircle2} tone="success" wash="mint" badge="Done" hint={completionRate} />
        <MetricCard label="Pending Tasks" value={data.cards.pendingTasks} icon={ListTodo} tone="warning" wash="sky" badge="Open" hint={`${data.cards.tasksUnderReview} in review`} />
        <MetricCard label="Overdue Tasks" value={data.cards.overdueTasks} icon={AlertTriangle} tone="danger" wash="peach" badge="Attention" hint={`${data.cards.activeProjects} active projects`} />
      </div>
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total Projects" value={data.cards.totalProjects} icon={FolderKanban} wash="sky" />
        <MetricCard label="Active Projects" value={data.cards.activeProjects} icon={FolderKanban} wash="mint" />
        <MetricCard label="Under Review" value={data.cards.tasksUnderReview} icon={ClipboardList} wash="lavender" />
        <MetricCard label="Team Members" value={data.cards.teamMembers} icon={CheckCircle2} wash="peach" />
      </div>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <DashboardCharts statusDistribution={data.statusDistribution} weeklyCompletion={data.weeklyCompletion} />
      </Suspense>
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Active project progress</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {data.projectProgress.map((project, index) => (
              <div key={project.id} className={`rounded-lg border border-border p-3 ${index % 2 === 0 ? "wash-sky" : "wash-mint"}`}>
                <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate font-semibold">{project.name}</span>
                  <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-medium tabular-nums">{project.progress}%</span>
                </div>
                <ProgressBar value={project.progress} className={index % 2 === 1 ? "[&>div]:bg-[var(--success-dot)]" : undefined} />
              </div>
            ))}
            {!data.projectProgress.length ? <p className="text-sm text-muted">No active projects.</p> : null}
          </CardContent>
        </Card>
        <Card className="lg:col-span-6">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Upcoming deadlines</CardTitle>
            <span className="text-[11px] text-muted">Next items</span>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5 text-xs">
            {data.upcomingDeadlines.map((item, index) => (
              <div key={item.id} className={`flex items-center justify-between gap-3 rounded-lg border border-border p-3 ${index % 2 === 0 ? "wash-peach" : "wash-lavender"}`}>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">{item.title}</p>
                  <p className="mt-1 text-[11px] text-muted">{item.taskCode}</p>
                </div>
                <span className="shrink-0 rounded-md bg-card px-2 py-0.5 font-medium tabular-nums text-warning">{formatDate(item.dueDate)}</span>
              </div>
            ))}
            {!data.upcomingDeadlines.length ? <p className="text-muted">No upcoming deadlines.</p> : null}
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Team workload</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {data.teamWorkload.map((row) => (
              <div key={row.name} className="flex justify-between gap-2 rounded-lg border border-border px-3 py-2">
                <span className="min-w-0 truncate">{row.name}</span>
                <span className="shrink-0 text-muted">
                  {row.pending} pending · {row.completed} done
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Overdue tasks</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {data.overdueList.map((item) => (
              <p key={item.id} className="break-words rounded-lg border border-border bg-[var(--danger-soft)] px-3 py-2 text-danger">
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
              <p key={item.id} className="break-words rounded-lg border border-border px-3 py-2">
                {item.summary}
              </p>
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
            <div key={task.id} className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
              <span className="min-w-0 break-words">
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

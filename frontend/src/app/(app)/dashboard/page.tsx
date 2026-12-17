import { lazy, Suspense, useMemo, useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, ClipboardList, Eye, FolderKanban, ListTodo, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { DatePicker } from "@/components/ui/date-picker";
import { PageHeader } from "@/components/ui/page-header";
import { MetricCard } from "@/components/ui/metric-card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { PriorityBadge } from "@/components/ui/priority-badge";
import { Avatar } from "@/components/ui/avatar-group";
import { useApiQuery } from "@/hooks/use-api-query";
import { formatDate, formatDateTime } from "@/lib/utils";

const DashboardCharts = lazy(() => import("@/components/charts/dashboard-charts"));

type Deadline = {
  id: string;
  title: string;
  dueDate: string;
  taskCode: string;
  priority?: string;
  project?: { id: string; name: string };
};

type Dashboard = {
  cards: Record<string, number>;
  statusDistribution: { name: string; value: number }[];
  weeklyCompletion: { label: string; completed: number }[];
  projectProgress: { id: string; name: string; progress: number; projectCode?: string }[];
  upcomingDeadlines: Deadline[];
  overdueList: Deadline[];
  recentActivity: { id: string; summary: string; createdAt: string; actor?: { name: string } }[];
  myTasks: { id: string; title: string; status: string; taskCode: string }[];
  teamWorkload: { name: string; pending: number; completed: number; total?: number }[];
};

function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading dashboard">
      <Skeleton className="h-12 w-full max-w-xl" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-28" />
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-20" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-12">
        <Skeleton className="h-64 lg:col-span-5" />
        <Skeleton className="h-64 lg:col-span-7" />
      </div>
      <div className="grid gap-4 lg:grid-cols-12">
        <Skeleton className="h-56 lg:col-span-6" />
        <Skeleton className="h-56 lg:col-span-6" />
      </div>
    </div>
  );
}

function EmptyNote({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted">{children}</p>;
}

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

  const completionRate = useMemo(() => {
    if (!data) return "0% rate";
    return data.cards.totalTasks ? `${((data.cards.completedTasks / data.cards.totalTasks) * 100).toFixed(1)}% rate` : "0% rate";
  }, [data]);

  if (dashboardQuery.isError && !data) {
    return (
      <Card className="p-5">
        <p className="text-sm font-medium text-foreground">Dashboard could not be loaded.</p>
        <p className="mt-1 text-sm text-muted">Refresh the page to try again.</p>
      </Card>
    );
  }

  if (!data) return <DashboardSkeleton />;

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-col gap-3 border-b border-border pb-3 xl:flex-row xl:items-end xl:justify-between">
        <PageHeader title="Dashboard" description={`${data.cards.totalProjects} ${data.cards.totalProjects === 1 ? "project" : "projects"} and ${data.cards.pendingTasks} pending ${data.cards.pendingTasks === 1 ? "task" : "tasks"}.`} />
        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 xl:w-auto xl:grid-cols-[168px_168px_148px_148px]">
          <label className="sr-only" htmlFor="dashboard-project">
            Project
          </label>
          <NativeSelect id="dashboard-project" className="h-8 w-full min-w-0 text-xs" value={filters.projectId} onChange={(event) => setFilters({ ...filters, projectId: event.target.value })}>
            <option value="">All projects</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </NativeSelect>
          <label className="sr-only" htmlFor="dashboard-member">
            Member
          </label>
          <NativeSelect id="dashboard-member" className="h-8 w-full min-w-0 text-xs" value={filters.memberId} onChange={(event) => setFilters({ ...filters, memberId: event.target.value })}>
            <option value="">All members</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </NativeSelect>
          <label className="sr-only" htmlFor="dashboard-from">
            From date
          </label>
          <DatePicker id="dashboard-from" className="h-8 w-full min-w-0 text-xs" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} aria-label="From date" />
          <label className="sr-only" htmlFor="dashboard-to">
            To date
          </label>
          <DatePicker id="dashboard-to" className="h-8 w-full min-w-0 text-xs" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} aria-label="To date" />
        </div>
      </div>
      {dashboardQuery.isFetching ? <p className="text-[12px] text-muted">Updating dashboard…</p> : null}
      {dashboardQuery.isError ? <p className="text-sm text-danger">Dashboard could not be refreshed. Showing the last loaded data.</p> : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total Tasks" value={data.cards.totalTasks} icon={ClipboardList} badge="Active" hint={`${data.cards.totalProjects} projects`} />
        <MetricCard label="Completed Tasks" value={data.cards.completedTasks} icon={CheckCircle2} tone="success" badge="Done" hint={completionRate} />
        <MetricCard label="Pending Tasks" value={data.cards.pendingTasks} icon={ListTodo} tone="warning" badge="Open" hint={`${data.cards.tasksUnderReview} in review`} />
        <MetricCard label="Overdue Tasks" value={data.cards.overdueTasks} icon={AlertTriangle} tone="danger" badge="Attention" hint={`${data.cards.activeProjects} active projects`} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard compact label="Total Projects" value={data.cards.totalProjects} icon={FolderKanban} />
        <MetricCard compact label="Active Projects" value={data.cards.activeProjects} icon={Activity} tone="success" />
        <MetricCard compact label="Under Review" value={data.cards.tasksUnderReview} icon={Eye} />
        <MetricCard compact label="Team Members" value={data.cards.teamMembers} icon={Users} />
      </div>
      <Suspense
        fallback={
          <div className="grid gap-4 lg:grid-cols-12">
            <Skeleton className="h-64 lg:col-span-5" />
            <Skeleton className="h-64 lg:col-span-7" />
          </div>
        }
      >
        <DashboardCharts statusDistribution={data.statusDistribution} weeklyCompletion={data.weeklyCompletion} />
      </Suspense>
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="min-w-0 lg:col-span-6">
          <CardHeader className="flex-row items-center justify-between gap-3">
            <CardTitle>Active project progress</CardTitle>
            <span className="text-[11px] tabular-nums text-muted">{data.projectProgress.length} {data.projectProgress.length === 1 ? "project" : "projects"}</span>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {data.projectProgress.map((project) => (
              <div key={project.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-foreground">{project.name}</p>
                  {project.projectCode ? <p className="text-[11px] text-muted">{project.projectCode}</p> : null}
                </div>
                <span className="text-xs font-semibold tabular-nums text-foreground">{project.progress}%</span>
                <div className="col-span-2">
                  <ProgressBar value={project.progress} />
                </div>
              </div>
            ))}
            {!data.projectProgress.length ? <EmptyNote>No active projects.</EmptyNote> : null}
          </CardContent>
        </Card>
        <Card className="min-w-0 lg:col-span-6">
          <CardHeader className="flex-row items-center justify-between gap-3">
            <CardTitle>Upcoming deadlines</CardTitle>
            <span className="text-[11px] text-muted">Next items</span>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {data.upcomingDeadlines.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-foreground">{item.title}</p>
                  <p className="mt-0.5 truncate text-[11px] text-muted">
                    {item.taskCode}
                    {item.project?.name ? ` · ${item.project.name}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-[11px] font-medium tabular-nums text-warning">{formatDate(item.dueDate)}</span>
                  {item.priority ? <PriorityBadge priority={item.priority} /> : null}
                </div>
              </div>
            ))}
            {!data.upcomingDeadlines.length ? <EmptyNote>No upcoming deadlines.</EmptyNote> : null}
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Team workload</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.teamWorkload.map((row) => {
              const total = row.total ?? row.pending + row.completed;
              const doneShare = total ? Math.round((row.completed / total) * 100) : 0;
              return (
                <div key={row.name} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <Avatar name={row.name} className="h-6 w-6" />
                      <span className="truncate text-[13px] font-medium">{row.name}</span>
                    </span>
                    <span className="shrink-0 text-[11px] tabular-nums text-muted">
                      {row.pending} pending · {row.completed} done
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
                    <div className="h-full rounded-full bg-[var(--success-dot)]" style={{ width: `${doneShare}%` }} />
                  </div>
                </div>
              );
            })}
            {!data.teamWorkload.length ? <EmptyNote>No workload data.</EmptyNote> : null}
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Overdue tasks</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.overdueList.map((item) => (
              <div key={item.id} className="rounded-lg border border-border bg-[var(--danger-soft)] px-3 py-2">
                <p className="break-words text-[13px] font-medium text-danger">
                  {item.taskCode} · {item.title}
                </p>
                <p className="mt-0.5 text-[11px] text-danger">Due {formatDate(item.dueDate)}</p>
              </div>
            ))}
            {!data.overdueList.length ? <EmptyNote>No overdue tasks.</EmptyNote> : null}
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Recent activities</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.recentActivity.map((item) => (
              <div key={item.id} className="flex gap-2.5">
                <Avatar name={item.actor?.name} className="mt-0.5 h-6 w-6 shrink-0" />
                <div className="min-w-0">
                  <p className="break-words text-[13px] text-foreground">{item.summary}</p>
                  <p className="mt-0.5 text-[11px] text-muted">{formatDateTime(item.createdAt)}</p>
                </div>
              </div>
            ))}
            {!data.recentActivity.length ? <EmptyNote>No recent activity.</EmptyNote> : null}
          </CardContent>
        </Card>
      </div>
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>My assigned tasks</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {data.myTasks.map((task) => (
            <div key={task.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
              <span className="min-w-0 break-words text-[13px]">
                <span className="text-muted">{task.taskCode}</span> · {task.title}
              </span>
              <StatusBadge status={task.status} />
            </div>
          ))}
          {!data.myTasks.length ? <EmptyNote>You have no open assigned tasks.</EmptyNote> : null}
        </CardContent>
      </Card>
    </div>
  );
}

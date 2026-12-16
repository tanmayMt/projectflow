import { lazy, Suspense, useState } from "react";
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

  return (
    <div className="space-y-5">
      <PageHeader title="Dashboard" description="Operational view for Suro Bharati Sangeet Kala Kendra." />
      <FilterBar>
        <NativeSelect className="w-full sm:w-44" value={filters.projectId} onChange={(event) => setFilters({ ...filters, projectId: event.target.value })}>
          <option value="">All projects</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect className="w-full sm:w-44" value={filters.memberId} onChange={(event) => setFilters({ ...filters, memberId: event.target.value })}>
          <option value="">All members</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </NativeSelect>
        <Input className="w-full sm:w-40" type="date" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} />
        <Input className="w-full sm:w-40" type="date" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} />
      </FilterBar>
      {dashboardQuery.isFetching ? <p className="text-[12px] text-muted">Updating dashboard…</p> : null}
      {dashboardQuery.isError ? <p className="text-sm text-danger">Dashboard could not be refreshed. Showing the last loaded data.</p> : null}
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
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <DashboardCharts statusDistribution={data.statusDistribution} weeklyCompletion={data.weeklyCompletion} />
      </Suspense>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Active project progress</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.projectProgress.map((project) => (
              <div key={project.id}>
                <div className="mb-1 flex justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate">{project.name}</span>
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
              <div key={row.name} className="flex justify-between gap-2">
                <span className="min-w-0 truncate">{row.name}</span>
                <span className="shrink-0 text-muted">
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
              <p key={item.id} className="break-words">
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
              <p key={item.id} className="break-words text-danger">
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
              <p key={item.id} className="break-words">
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
            <div key={task.id} className="flex items-center justify-between gap-2">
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

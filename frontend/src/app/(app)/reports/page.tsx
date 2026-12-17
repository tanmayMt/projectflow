import { lazy, Suspense, useMemo, useState } from "react";
import { CheckCircle2, Download, ListChecks, TriangleAlert, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { NativeSelect } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/page-header";
import { usePageActions } from "@/lib/page-actions";
import { useApi } from "@/hooks/use-api";
import { useApiQuery } from "@/hooks/use-api-query";
import { Skeleton } from "@/components/ui/skeleton";
import { download } from "@/lib/api";
import { initials, cn } from "@/lib/utils";
import { Link } from "@/lib/router";

const ReportCharts = lazy(() => import("@/components/charts/report-charts"));

type RangeKey = "all" | "7" | "30" | "90" | "custom";

const ranges: { key: Exclude<RangeKey, "custom">; label: string }[] = [
  { key: "all", label: "All" },
  { key: "7", label: "7D" },
  { key: "30", label: "30D" },
  { key: "90", label: "90D" },
];

const avatarTones = [
  "bg-[#ECFDF5] text-[#065F46] dark:bg-[#163024] dark:text-[#86EFAC]",
  "bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#1C2A44] dark:text-[#93C5FD]",
  "bg-[#EEF2FF] text-[#3730A3] dark:bg-[#27254A] dark:text-[#C7D2FE]",
  "bg-[#FFF7ED] text-[#9A3412] dark:bg-[#3A2418] dark:text-[#FDBA74]",
  "bg-secondary text-foreground",
];

function toneFor(name?: string) {
  const source = name ?? "";
  let hash = 0;
  for (const char of source) hash = (hash + char.charCodeAt(0)) % avatarTones.length;
  return avatarTones[hash];
}

function isoDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function rangeDates(days: number) {
  const to = new Date();
  const from = new Date();
  from.setDate(to.getDate() - (days - 1));
  return { from: isoDate(from), to: isoDate(to) };
}

export default function ReportsPage() {
  const { token } = useApi();
  const [projectId, setProjectId] = useState("");
  const [range, setRange] = useState<RangeKey>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const filters = useMemo(() => ({ projectId, from, to }), [projectId, from, to]);
  const projectsQuery = useApiQuery<any[]>(["projects", "options"], "/api/projects?pageSize=50", { staleTime: 60_000 });
  const reportParams = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => value && reportParams.set(key, value));
  const reportsQuery = useApiQuery<any>(["reports", filters], `/api/reports?${reportParams.toString()}`);
  const projects = projectsQuery.data ?? [];
  const data = reportsQuery.data;

  async function exportCsv() {
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => value && params.set(key, value));
      const blob = await download(`/api/reports/export?${params.toString()}`, token);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "projectflow-report.csv";
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success("Report CSV downloaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not export the report");
    }
  }

  usePageActions(
    <Button size="sm" onClick={() => void exportCsv()}>
      <Download className="h-3.5 w-3.5" />
      Export CSV
    </Button>,
    [filters, token],
  );

  function applyRange(next: Exclude<RangeKey, "custom">) {
    setRange(next);
    if (next === "all") {
      setFrom("");
      setTo("");
      return;
    }
    const dates = rangeDates(Number(next));
    setFrom(dates.from);
    setTo(dates.to);
  }

  if (!data) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const totalTasks = (data.taskStatus ?? []).reduce((sum: number, row: { count: number }) => sum + row.count, 0);
  const completed = (data.taskStatus ?? []).find((row: { status: string }) => row.status === "COMPLETED")?.count ?? 0;
  const completionRate = totalTasks ? Math.round((completed / totalTasks) * 100) : 0;
  const overdue = data.overdue ?? [];
  const members = [...(data.memberCompletion ?? [])].sort((a: { rate: number }, b: { rate: number }) => b.rate - a.rate);
  const topRate = members[0]?.rate ?? 0;
  const weekCompleted = data.weekly?.[data.weekly.length - 1]?.completed ?? 0;
  const projectsRows = data.projectCompletion ?? [];
  const projectCount = projectsRows.length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <PageHeader
          title="Reports & Analytics"
          description="Task velocity, priority distribution, and delivery health across Suro Bharati."
        />
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect
            className="h-8 w-auto min-w-44 px-3 text-xs font-medium"
            value={projectId}
            aria-label="Filter by project"
            onChange={(event) => setProjectId(event.target.value)}
          >
            <option value="">All projects ({projects.length})</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.projectCode ? `${project.projectCode} · ${project.name}` : project.name}
              </option>
            ))}
          </NativeSelect>
          <div className="inline-flex items-center rounded-lg border border-border bg-secondary p-0.5" role="group" aria-label="Date range">
            {ranges.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => applyRange(item.key)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  range === item.key ? "bg-card text-foreground shadow-[var(--shadow-card)]" : "text-muted hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <DatePicker
            className="h-8 w-[9.5rem] text-xs"
            value={from}
            aria-label="From date"
            onChange={(event) => {
              setFrom(event.target.value);
              setRange("custom");
            }}
          />
          <DatePicker
            className="h-8 w-[9.5rem] text-xs"
            value={to}
            aria-label="To date"
            onChange={(event) => {
              setTo(event.target.value);
              setRange("custom");
            }}
          />
          <Button size="sm" className="md:hidden" onClick={() => void exportCsv()}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      <section aria-label="Key Metrics" className="grid grid-cols-2 items-stretch gap-3.5 lg:grid-cols-4">
        <div className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Total Tasks</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF7ED] text-[#9A3412] dark:bg-[#3A2418] dark:text-[#FDBA74]">
              <ListChecks className="h-4 w-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tabular-nums text-foreground">{totalTasks}</span>
            <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[#065F46] dark:bg-[#163024] dark:text-[#86EFAC]">
              {weekCompleted} closed this week
            </span>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Completion Rate</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#065F46] dark:bg-[#163024] dark:text-[#86EFAC]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tabular-nums text-foreground">{completionRate}%</span>
            <span className="text-[11px] font-medium tabular-nums text-muted">
              {completed} of {totalTasks} done
            </span>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Overdue Tasks</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-danger-soft text-danger">
              <TriangleAlert className="h-4 w-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tabular-nums text-danger">{overdue.length}</span>
            <span className="rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-medium text-danger">
              {overdue.length ? "Needs review" : "On track"}
            </span>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Active Contributors</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#1C2A44] dark:text-[#93C5FD]">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tabular-nums text-foreground">{members.length}</span>
            <span className="text-[11px] font-medium tabular-nums text-muted">{topRate}% top rate</span>
          </div>
        </div>
      </section>

      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <ReportCharts data={data} />
      </Suspense>

      <section aria-label="Project Completion" className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Project Completion</h2>
            <p className="mt-0.5 text-xs text-muted">Delivery progress across {projectCount} {projectCount === 1 ? "project" : "projects"}</p>
          </div>
          <span className="text-xs font-medium tabular-nums text-muted">
            {projectCount} {projectCount === 1 ? "project" : "projects"}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-secondary/70 text-[11px] font-semibold uppercase tracking-wider text-muted">
                <th className="px-4 py-2.5">Project</th>
                <th className="w-56 px-4 py-2.5">Progress</th>
                <th className="w-24 px-4 py-2.5 text-right">Tasks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-xs">
              {projectsRows.length === 0 ? (
                <tr>
                  <td className="px-4 py-6 text-muted" colSpan={3}>
                    No projects match the current filters.
                  </td>
                </tr>
              ) : null}
              {projectsRows.map((row: any) => (
                <tr key={row.id} className="transition-colors hover:bg-secondary/40">
                  <td className="px-4 py-3 font-medium text-foreground">
                    <Link href={`/projects/${row.id}`} className="hover:text-primary">
                      <span className="mr-1.5 tabular-nums text-muted">{row.projectCode}</span>
                      <span>{row.name}</span>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, row.progress || 0))}%` }} />
                      </div>
                      <span className={cn("w-9 text-right font-medium tabular-nums", row.progress ? "text-foreground" : "text-muted")}>{row.progress}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-muted">
                    {row.completed}/{row.taskCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label="Overdue Tasks and Member Performance" className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
        <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Overdue Tasks</h2>
              <p className="mt-0.5 text-xs text-muted">Deliverables past due date requiring action</p>
            </div>
            <span className="rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-semibold tabular-nums text-danger">{overdue.length} overdue</span>
          </div>
          <div className="flex-1 divide-y divide-border">
            {overdue.length === 0 ? <p className="px-4 py-6 text-xs text-muted">There are no overdue tasks in this range.</p> : null}
            {overdue.map((row: any, index: number) => (
              <div key={`${row.taskCode}-${index}`} className="flex items-start justify-between gap-3 px-4 py-3 transition-colors hover:bg-secondary/40">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">
                    <span className="mr-1 tabular-nums text-muted">{row.taskCode}</span>
                    <span>{row.title}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">{row.project}</p>
                </div>
                <span className="shrink-0 rounded-md bg-danger-soft px-2 py-0.5 text-[11px] font-medium text-danger">Overdue</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Member Completion</h2>
              <p className="mt-0.5 text-xs text-muted">Individual task closure rate across {members.length} members</p>
            </div>
            <span className="text-xs font-medium tabular-nums text-muted">Sorted by rate</span>
          </div>
          <div className="flex-1 divide-y divide-border">
            {members.length === 0 ? <p className="px-4 py-6 text-xs text-muted">No member completion records are available.</p> : null}
            {members.map((row: any) => (
              <div key={row.name} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold", toneFor(row.name))}>{initials(row.name)}</span>
                  <span className="truncate text-xs font-medium text-foreground">{row.name}</span>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-xs tabular-nums text-muted">
                    {row.completed}/{row.total}
                  </span>
                  <div className="h-1.5 w-20 overflow-hidden rounded-full bg-secondary">
                    <div className={cn("h-full rounded-full", row.rate >= 40 ? "bg-[var(--success-dot)]" : "bg-primary")} style={{ width: `${row.rate}%` }} />
                  </div>
                  <span className={cn("w-9 text-right text-xs font-semibold tabular-nums", row.rate ? "text-foreground" : "text-muted")}>{row.rate}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

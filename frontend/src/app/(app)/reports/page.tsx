import { lazy, Suspense, useState } from "react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar } from "@/components/ui/filter-bar";
import { DataTable } from "@/components/ui/data-table";
import { ProgressBar } from "@/components/ui/progress-bar";
import { usePageActions } from "@/lib/page-actions";
import { useApi } from "@/hooks/use-api";
import { useApiQuery } from "@/hooks/use-api-query";
import { Skeleton } from "@/components/ui/skeleton";
import { download } from "@/lib/api";

const ReportCharts = lazy(() => import("@/components/charts/report-charts"));

export default function ReportsPage() {
  const { token } = useApi();
  const [filters, setFilters] = useState({ projectId: "", from: "", to: "" });
  const projectsQuery = useApiQuery<any[]>(["projects", "options"], "/api/projects?pageSize=50", { staleTime: 60_000 });
  const reportParams = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => value && reportParams.set(key, value));
  const reportsQuery = useApiQuery<any>(["reports", filters], `/api/reports?${reportParams.toString()}`);
  const projects = projectsQuery.data ?? [];
  const data = reportsQuery.data;

  async function exportCsv() {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => value && params.set(key, value));
    const blob = await download(`/api/reports/export?${params.toString()}`, token);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "projectflow-report.csv";
    anchor.click();
  }

  usePageActions(
    <Button size="sm" onClick={() => void exportCsv()}>
      Export CSV
    </Button>,
    [filters, token],
  );

  if (!data) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const projectRows = (data.projectCompletion ?? []).map((row: any) => ({ ...row, id: row.id }));
  const overdueRows = (data.overdue ?? []).map((row: any, index: number) => ({ ...row, id: row.taskCode ?? String(index) }));
  const memberRows = (data.memberCompletion ?? []).map((row: any) => ({ ...row, id: row.name }));

  return (
    <div className="space-y-4">
      <PageHeader title="Reports" actions={<Button onClick={() => void exportCsv()}>Export CSV</Button>} />
      <FilterBar>
        <SearchableSelect
          className="w-full sm:w-56"
          value={filters.projectId}
          onChange={(projectId) => setFilters({ ...filters, projectId })}
          placeholder="All projects"
          options={projects.map((project) => ({ value: project.id, label: project.name }))}
        />
        <DatePicker className="w-full sm:w-40" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} aria-label="From date" />
        <DatePicker className="w-full sm:w-40" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} aria-label="To date" />
      </FilterBar>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <ReportCharts data={data} />
      </Suspense>
      <Card>
        <CardHeader>
          <CardTitle>Project completion</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable<any>
            rows={projectRows}
            emptyTitle="No project data"
            emptyDescription="No projects match the current filters."
            columns={[
              { key: "name", header: "Project", sortable: true, render: (row) => `${row.projectCode} · ${row.name}` },
              {
                key: "progress",
                header: "Progress",
                sortable: true,
                render: (row) => (
                  <div className="min-w-28">
                    <ProgressBar value={row.progress} />
                    <p className="mt-1 text-[12px] text-muted">{row.progress}%</p>
                  </div>
                ),
              },
              { key: "tasks", header: "Tasks", render: (row) => `${row.completed}/${row.taskCount}` },
            ]}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Overdue tasks</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable<any>
            rows={overdueRows}
            emptyTitle="No overdue tasks"
            emptyDescription="There are no overdue tasks in this range."
            columns={[
              { key: "task", header: "Task", render: (row) => `${row.taskCode} · ${row.title}` },
              { key: "project", header: "Project", render: (row) => row.project },
            ]}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Member completion</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable<any>
            rows={memberRows}
            emptyTitle="No member data"
            emptyDescription="No member completion records are available."
            columns={[
              { key: "name", header: "Member", sortable: true, render: (row) => row.name },
              { key: "completed", header: "Completed", render: (row) => `${row.completed}/${row.total}` },
              { key: "rate", header: "Rate", sortable: true, render: (row) => `${row.rate}%` },
            ]}
          />
        </CardContent>
      </Card>
      {null}
    </div>
  );
}

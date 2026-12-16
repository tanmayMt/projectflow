import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar } from "@/components/ui/filter-bar";
import { DataTable } from "@/components/ui/data-table";
import { ProgressBar } from "@/components/ui/progress-bar";
import { usePageActions } from "@/lib/page-actions";
import { useApi } from "@/hooks/use-api";
import { download } from "@/lib/api";

export default function ReportsPage() {
  const { request, token } = useApi();
  const [projects, setProjects] = useState<any[]>([]);
  const [filters, setFilters] = useState({ projectId: "", from: "", to: "" });
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    request("/api/projects?pageSize=50").then(setProjects).catch(() => undefined);
  }, [request]);

  useEffect(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => value && params.set(key, value));
    request(`/api/reports?${params.toString()}`).then(setData).catch(() => undefined);
  }, [filters, request]);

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

  if (!data) return <p className="text-sm text-muted">Loading reports...</p>;

  const projectRows = (data.projectCompletion ?? []).map((row: any) => ({ ...row, id: row.id }));
  const overdueRows = (data.overdue ?? []).map((row: any, index: number) => ({ ...row, id: row.taskCode ?? String(index) }));
  const memberRows = (data.memberCompletion ?? []).map((row: any) => ({ ...row, id: row.name }));

  return (
    <div className="space-y-4">
      <PageHeader title="Reports" actions={<Button onClick={() => void exportCsv()}>Export CSV</Button>} />
      <FilterBar>
        <NativeSelect className="w-48" value={filters.projectId} onChange={(event) => setFilters({ ...filters, projectId: event.target.value })}>
          <option value="">All projects</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </NativeSelect>
        <Input className="w-40" type="date" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} />
        <Input className="w-40" type="date" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} />
      </FilterBar>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Task status report</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer>
              <BarChart data={data.taskStatus}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="status" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563EB" radius={4} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Priority distribution</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer>
              <BarChart data={data.priorityDistribution}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="priority" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#D97706" radius={4} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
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
      <Card>
        <CardHeader>
          <CardTitle>Weekly and monthly completion</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={data.weekly}>
                <XAxis dataKey="label" hide />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="completed" fill="#2563EB" radius={4} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={data.monthly}>
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="completed" fill="#16A34A" radius={4} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

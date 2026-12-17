import { useSearchParams } from "@/lib/router";
import { Suspense, useEffect, useState } from "react";
import { NativeSelect } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar } from "@/components/ui/filter-bar";
import { SearchInput } from "@/components/ui/search-input";
import { DataTable } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/status-badge";
import { PriorityBadge } from "@/components/ui/priority-badge";
import { LazyTaskDrawer } from "@/components/tasks/lazy-task-drawer";
import { useApiMetaQuery } from "@/hooks/use-api-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { formatDate, statusLabel } from "@/lib/utils";
import { invalidateTaskViews } from "@/lib/query-client";

const PAGE_SIZE = 20;

function TasksPageInner() {
  const search = useSearchParams();
  const [q, setQ] = useState(() => sessionStorage.getItem("projectflow.tasks.q") ?? "");
  const [status, setStatus] = useState(() => sessionStorage.getItem("projectflow.tasks.status") ?? "");
  const [priority, setPriority] = useState(() => sessionStorage.getItem("projectflow.tasks.priority") ?? "");
  const [sort, setSort] = useState(() => sessionStorage.getItem("projectflow.tasks.sort") ?? "dueDate");
  const [page, setPage] = useState(() => Number(sessionStorage.getItem("projectflow.tasks.page") ?? 1) || 1);
  const [taskId, setTaskId] = useState<string | null>(search.get("task"));
  const [selected, setSelected] = useState<string[]>([]);
  const debouncedQ = useDebouncedValue(q);

  useEffect(() => {
    const next = search.get("task");
    if (next) setTaskId(next);
  }, [search]);

  useEffect(() => {
    sessionStorage.setItem("projectflow.tasks.q", q);
    sessionStorage.setItem("projectflow.tasks.status", status);
    sessionStorage.setItem("projectflow.tasks.priority", priority);
    sessionStorage.setItem("projectflow.tasks.sort", sort);
    sessionStorage.setItem("projectflow.tasks.page", String(page));
  }, [q, status, priority, sort, page]);

  const params = new URLSearchParams({ mine: "true", pageSize: String(PAGE_SIZE), page: String(page), q: debouncedQ, sort });
  if (status) params.set("status", status);
  if (priority) params.set("priority", priority);

  const tasksQuery = useApiMetaQuery<any[]>(["tasks", "mine", debouncedQ, status, priority, sort, page], `/api/tasks?${params.toString()}`);
  const tasks = tasksQuery.data?.data ?? [];
  const pageCount = Number(tasksQuery.data?.meta?.totalPages ?? 1);

  return (
    <div className="space-y-4">
      <PageHeader title="My Tasks" description="Assigned work, deadlines and review submissions." />
      <FilterBar>
        <SearchInput className="w-full max-w-xs" value={q} onChange={(value) => { setQ(value); setPage(1); }} placeholder="Search tasks" />
        <NativeSelect className="w-full sm:w-40" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          {["TODO", "IN_PROGRESS", "UNDER_REVIEW", "COMPLETED"].map((item) => (
            <option key={item} value={item}>
              {statusLabel[item]}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect className="w-full sm:w-36" value={priority} onChange={(event) => { setPriority(event.target.value); setPage(1); }}>
          <option value="">All priorities</option>
          {["LOW", "MEDIUM", "HIGH", "URGENT"].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </NativeSelect>
        <NativeSelect className="w-full sm:w-36" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
          <option value="dueDate">Deadline</option>
          <option value="priority">Priority</option>
          <option value="status">Status</option>
        </NativeSelect>
      </FilterBar>
      {tasksQuery.isError ? <p className="text-sm text-danger">Tasks could not be loaded.</p> : null}
      <DataTable
        loading={tasksQuery.isLoading && !tasksQuery.data}
        selectable
        selectedIds={selected}
        onSelectedChange={setSelected}
        rows={tasks}
        page={page}
        pageCount={pageCount}
        onPageChange={setPage}
        emptyTitle="No assigned tasks"
        emptyDescription="When a manager assigns work, it will appear here."
        onRowClick={(row) => setTaskId(row.id)}
        columns={[
          {
            key: "title",
            header: "Task",
            sortable: true,
            sortValue: (row) => row.title,
            render: (row) => (
              <span>
                {row.taskCode} · {row.title} {row.overdue ? <span className="text-danger">Overdue</span> : null}
              </span>
            ),
          },
          { key: "status", header: "Status", sortable: true, render: (row) => <StatusBadge status={row.status} /> },
          { key: "priority", header: "Priority", sortable: true, render: (row) => <PriorityBadge priority={row.priority} /> },
          { key: "dueDate", header: "Due", sortable: true, sortValue: (row) => row.dueDate ?? "", render: (row) => formatDate(row.dueDate) },
          { key: "progress", header: "Progress", sortable: true, render: (row) => `${row.progress}%` },
        ]}
      />
      <LazyTaskDrawer taskId={taskId} onClose={() => setTaskId(null)} onChanged={() => void invalidateTaskViews()} />
    </div>
  );
}

export default function TasksPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading tasks...</p>}>
      <TasksPageInner />
    </Suspense>
  );
}

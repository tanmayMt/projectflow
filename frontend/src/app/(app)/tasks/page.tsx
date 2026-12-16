import { useSearchParams } from "@/lib/router";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";
import { NativeSelect } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar } from "@/components/ui/filter-bar";
import { SearchInput } from "@/components/ui/search-input";
import { DataTable } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/status-badge";
import { PriorityBadge } from "@/components/ui/priority-badge";
import { TaskDrawer } from "@/components/tasks/task-drawer";
import { useApi } from "@/hooks/use-api";
import { formatDate, statusLabel } from "@/lib/utils";

function TasksPageInner() {
  const search = useSearchParams();
  const { request } = useApi();
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [sort, setSort] = useState("dueDate");
  const [taskId, setTaskId] = useState<string | null>(search.get("task"));
  const [selected, setSelected] = useState<string[]>([]);

  async function load() {
    setLoading(true);
    const params = new URLSearchParams({ mine: "true", pageSize: "100", q, sort });
    if (status) params.set("status", status);
    if (priority) params.set("priority", priority);
    setTasks(await request(`/api/tasks?${params.toString()}`));
    setLoading(false);
  }

  useEffect(() => {
    load().catch((error) => {
      toast.error(error.message);
      setLoading(false);
    });
  }, [q, status, priority, sort, request]);

  return (
    <div className="space-y-4">
      <PageHeader title="My Tasks" description="Assigned work, deadlines and review submissions." />
      <FilterBar>
        <SearchInput className="w-full max-w-xs" value={q} onChange={setQ} placeholder="Search tasks" />
        <NativeSelect className="w-40" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All statuses</option>
          {["TODO", "IN_PROGRESS", "UNDER_REVIEW", "COMPLETED"].map((item) => (
            <option key={item} value={item}>
              {statusLabel[item]}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect className="w-36" value={priority} onChange={(event) => setPriority(event.target.value)}>
          <option value="">All priorities</option>
          {["LOW", "MEDIUM", "HIGH", "URGENT"].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </NativeSelect>
        <NativeSelect className="w-36" value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="dueDate">Deadline</option>
          <option value="priority">Priority</option>
          <option value="status">Status</option>
        </NativeSelect>
      </FilterBar>
      <DataTable
        loading={loading}
        selectable
        selectedIds={selected}
        onSelectedChange={setSelected}
        rows={tasks}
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
      <TaskDrawer taskId={taskId} onClose={() => setTaskId(null)} onChanged={load} />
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

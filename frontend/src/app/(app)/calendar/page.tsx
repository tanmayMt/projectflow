import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar } from "@/components/ui/filter-bar";
import { TaskDrawer } from "@/components/tasks/task-drawer";
import { useApi } from "@/hooks/use-api";
import { formatDate } from "@/lib/utils";

export default function CalendarPage() {
  const { request } = useApi();
  const [view, setView] = useState<"month" | "week">("month");
  const [cursor, setCursor] = useState(new Date());
  const [projectId, setProjectId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [projects, setProjects] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [data, setData] = useState<{ tasks: any[]; projectDeadlines: any[] }>({ tasks: [], projectDeadlines: [] });
  const [taskId, setTaskId] = useState<string | null>(null);

  const range = useMemo(() => {
    const start = new Date(cursor);
    const end = new Date(cursor);
    if (view === "month") {
      start.setDate(1);
      end.setMonth(end.getMonth() + 1, 0);
    } else {
      const day = start.getDay();
      start.setDate(start.getDate() - day);
      end.setDate(start.getDate() + 6);
    }
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }, [cursor, view]);

  useEffect(() => {
    request("/api/projects?pageSize=50").then(setProjects).catch(() => undefined);
    request("/api/users?pageSize=50").then(setMembers).catch(() => undefined);
  }, [request]);

  useEffect(() => {
    const params = new URLSearchParams({ from: range.start.toISOString(), to: range.end.toISOString() });
    if (projectId) params.set("projectId", projectId);
    if (assigneeId) params.set("assigneeId", assigneeId);
    request<{ tasks: any[]; projectDeadlines: any[] }>(`/api/calendar?${params.toString()}`).then(setData).catch((error) => toast.error(error.message));
  }, [range, projectId, assigneeId, request]);

  const days = useMemo(() => {
    const items: Date[] = [];
    const current = new Date(range.start);
    while (current <= range.end) {
      items.push(new Date(current));
      current.setDate(current.getDate() + 1);
    }
    return items;
  }, [range]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Calendar"
        actions={
          <>
            <Button variant="outline" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - (view === "month" ? 30 : 7)))}>
              Previous
            </Button>
            <Button variant="outline" onClick={() => setCursor(new Date())}>
              Today
            </Button>
            <Button variant="outline" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + (view === "month" ? 30 : 7)))}>
              Next
            </Button>
            <Button variant={view === "month" ? "default" : "outline"} onClick={() => setView("month")}>
              Month
            </Button>
            <Button variant={view === "week" ? "default" : "outline"} onClick={() => setView("week")}>
              Week
            </Button>
          </>
        }
      />
      <FilterBar>
        <NativeSelect className="w-48" value={projectId} onChange={(event) => setProjectId(event.target.value)}>
          <option value="">All projects</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect className="w-44" value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}>
          <option value="">All assignees</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </NativeSelect>
      </FilterBar>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-7">
        {days.map((day) => {
          const key = day.toISOString().slice(0, 10);
          const dayTasks = data.tasks.filter((task) => (task.dueDate && task.dueDate.slice(0, 10) === key) || (task.startDate && task.startDate.slice(0, 10) === key));
          const dayProjects = data.projectDeadlines.filter((project) => project.endDate.slice(0, 10) === key);
          return (
            <div key={key} className="min-h-28 rounded-lg border border-border bg-card p-2">
              <p className="text-[12px] font-medium">{day.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</p>
              {dayProjects.map((project) => (
                <p key={project.id} className="mt-1 text-[11px] text-primary">
                  Project due: {project.name}
                </p>
              ))}
              {dayTasks.map((task) => (
                <button key={task.id} className="mt-1 block w-full truncate text-left text-[11px] hover:underline" onClick={() => setTaskId(task.id)}>
                  {task.overdue ? "Overdue · " : ""}
                  {task.title}
                </button>
              ))}
            </div>
          );
        })}
      </div>
      <div>
        <h2 className="mb-2 text-base font-semibold">Upcoming in this range</h2>
        {data.tasks.map((task) => (
          <button key={task.id} className="block text-sm text-muted" onClick={() => setTaskId(task.id)}>
            {task.taskCode} · {task.title} · {formatDate(task.dueDate)}
          </button>
        ))}
      </div>
      <TaskDrawer taskId={taskId} onClose={() => setTaskId(null)} />
    </div>
  );
}

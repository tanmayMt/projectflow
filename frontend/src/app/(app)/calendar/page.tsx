import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar } from "@/components/ui/filter-bar";
import { LazyTaskDrawer } from "@/components/tasks/lazy-task-drawer";
import { useApiQuery } from "@/hooks/use-api-query";
import { formatDate } from "@/lib/utils";

export default function CalendarPage() {
  const [view, setView] = useState<"month" | "week">("month");
  const [cursor, setCursor] = useState(new Date());
  const [projectId, setProjectId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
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

  const projectsQuery = useApiQuery<any[]>(["projects", "options"], "/api/projects?pageSize=50", { staleTime: 60_000 });
  const membersQuery = useApiQuery<any[]>(["users", "options"], "/api/users?pageSize=50", { staleTime: 60_000 });
  const calendarParams = new URLSearchParams({ from: range.start.toISOString(), to: range.end.toISOString() });
  if (projectId) calendarParams.set("projectId", projectId);
  if (assigneeId) calendarParams.set("assigneeId", assigneeId);
  const calendarQuery = useApiQuery<{ tasks: any[]; projectDeadlines: any[] }>(
    ["calendar", range.start.toISOString(), range.end.toISOString(), projectId, assigneeId],
    `/api/calendar?${calendarParams.toString()}`,
  );
  const projects = projectsQuery.data ?? [];
  const members = membersQuery.data ?? [];
  const data = calendarQuery.data ?? { tasks: [], projectDeadlines: [] };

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
      {calendarQuery.isError ? <p className="text-sm text-danger">Calendar could not be loaded.</p> : null}
      <div className="overflow-x-auto">
      <div className="grid min-w-[720px] grid-cols-7 gap-2 md:min-w-0">
        {days.map((day) => {
          const key = day.toISOString().slice(0, 10);
          const dayTasks = data.tasks.filter((task) => (task.dueDate && task.dueDate.slice(0, 10) === key) || (task.startDate && task.startDate.slice(0, 10) === key));
          const dayProjects = data.projectDeadlines.filter((project) => project.endDate.slice(0, 10) === key);
          return (
            <div key={key} className="min-h-28 rounded-xl border border-border bg-secondary/40 p-2">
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
      </div>
      <div>
        <h2 className="mb-2 text-base font-semibold">Upcoming in this range</h2>
        {data.tasks.map((task) => (
          <button key={task.id} className="block text-sm text-muted" onClick={() => setTaskId(task.id)}>
            {task.taskCode} · {task.title} · {formatDate(task.dueDate)}
          </button>
        ))}
      </div>
      <LazyTaskDrawer taskId={taskId} onClose={() => setTaskId(null)} />
    </div>
  );
}

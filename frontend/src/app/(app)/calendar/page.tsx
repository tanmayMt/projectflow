import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/select";
import { LazyTaskDrawer } from "@/components/tasks/lazy-task-drawer";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { useApi } from "@/hooks/use-api";
import { useApiQuery } from "@/hooks/use-api-query";
import { usePageActions } from "@/lib/page-actions";
import { invalidateTaskViews } from "@/lib/query-client";
import { Link } from "@/lib/router";
import { cn } from "@/lib/utils";

type CalendarTask = {
  id: string;
  taskCode: string;
  title: string;
  status: string;
  startDate: string | null;
  dueDate: string | null;
  overdue: boolean;
  project: { id: string; name: string };
  assignees: { user: { id: string; name: string } }[];
};

type ProjectDeadline = {
  id: string;
  name: string;
  endDate: string;
};

type AgendaItem =
  | { kind: "task"; id: string; title: string; meta: string; overdue: boolean; tone: string }
  | { kind: "milestone"; id: string; title: string; meta: string };

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function localKey(value: Date | string) {
  const date = typeof value === "string" ? new Date(value) : value;
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function startOfDay(value: Date) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

function endOfDay(value: Date) {
  const date = new Date(value);
  date.setHours(23, 59, 59, 999);
  return date;
}

function addDays(value: Date, amount: number) {
  const date = new Date(value);
  date.setDate(date.getDate() + amount);
  return date;
}

function mondayOf(value: Date) {
  const date = startOfDay(value);
  const offset = (date.getDay() + 6) % 7;
  return addDays(date, -offset);
}

function monthGrid(cursor: Date) {
  const start = mondayOf(new Date(cursor.getFullYear(), cursor.getMonth(), 1));
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

function taskTone(task: CalendarTask) {
  if (task.overdue) return "calendar-chip-overdue border bg-[#FEF2F2] text-[#B91C1C] dark:bg-[#3F1D1D] dark:text-[#FCA5A5]";
  if (task.status === "COMPLETED") return "bg-[#ECFDF5] text-[#065F46] dark:bg-[#163024] dark:text-[#86EFAC]";
  if (task.status === "UNDER_REVIEW") return "bg-[#EEF2FF] text-[#3730A3] dark:bg-[#27254A] dark:text-[#C7D2FE]";
  return "bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#1C2A44] dark:text-[#93C5FD]";
}

function assigneeLabel(task: CalendarTask) {
  return task.assignees.map((item) => item.user.name).filter(Boolean).join(", ") || "Unassigned";
}

export default function CalendarPage() {
  const { role, user } = useApi();
  const [view, setView] = useState<"month" | "week" | "agenda">("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [projectId, setProjectId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState(() => localKey(new Date()));
  const [createOpen, setCreateOpen] = useState(false);
  const [createDate, setCreateDate] = useState<string | undefined>();

  const visibleDays = useMemo(() => {
    if (view === "week") {
      const start = mondayOf(cursor);
      return Array.from({ length: 7 }, (_, index) => addDays(start, index));
    }
    const cells = monthGrid(cursor);
    let lastInMonth = cells.length - 1;
    for (let index = cells.length - 1; index >= 0; index -= 1) {
      if (cells[index].getMonth() === cursor.getMonth()) {
        lastInMonth = index;
        break;
      }
    }
    return cells.slice(0, Math.ceil((lastInMonth + 1) / 7) * 7);
  }, [cursor, view]);

  const range = useMemo(() => {
    const start = startOfDay(visibleDays[0] ?? cursor);
    const end = endOfDay(visibleDays[visibleDays.length - 1] ?? cursor);
    return { start, end };
  }, [cursor, visibleDays]);

  const projectsQuery = useApiQuery<any[]>(["projects", "options"], "/api/projects?pageSize=50", { staleTime: 60_000 });
  const membersQuery = useApiQuery<any[]>(["users", "options"], "/api/users?pageSize=50", { staleTime: 60_000 });
  const calendarParams = new URLSearchParams({ from: range.start.toISOString(), to: range.end.toISOString() });
  if (projectId) calendarParams.set("projectId", projectId);
  if (assigneeId) calendarParams.set("assigneeId", assigneeId);
  const calendarQuery = useApiQuery<{ tasks: CalendarTask[]; projectDeadlines: ProjectDeadline[] }>(
    ["calendar", range.start.toISOString(), range.end.toISOString(), projectId, assigneeId],
    `/api/calendar?${calendarParams.toString()}`,
  );
  const projects = projectsQuery.data ?? [];
  const manageableProjects = role === "ADMIN" ? projects : projects.filter((project) => project.managerId === user?.id);
  const canCreate = manageableProjects.length > 0;
  const members = membersQuery.data ?? [];
  const data = calendarQuery.data ?? { tasks: [], projectDeadlines: [] };

  const itemsByDay = useMemo(() => {
    const map = new Map<string, AgendaItem[]>();
    const push = (key: string, item: AgendaItem) => {
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    };
    for (const project of data.projectDeadlines) {
      push(localKey(project.endDate), {
        kind: "milestone",
        id: project.id,
        title: `Due: ${project.name}`,
        meta: "Milestone · Project deadline",
      });
    }
    for (const task of data.tasks) {
      const key = task.dueDate ? localKey(task.dueDate) : task.startDate ? localKey(task.startDate) : "";
      if (!key) continue;
      push(key, {
        kind: "task",
        id: task.id,
        title: task.overdue ? `Overdue: ${task.title}` : task.title,
        meta: `${task.project.name} · ${assigneeLabel(task)}`,
        overdue: task.overdue,
        tone: taskTone(task),
      });
    }
    return map;
  }, [data.projectDeadlines, data.tasks]);

  const deliverableCount = data.tasks.length + data.projectDeadlines.length;
  const todayKey = localKey(new Date());
  const selectedItems = itemsByDay.get(selectedKey) ?? [];
  const selectedDate = useMemo(() => {
    const [year, month, day] = selectedKey.split("-").map(Number);
    return new Date(year, month - 1, day);
  }, [selectedKey]);

  useEffect(() => {
    if (visibleDays.some((day) => localKey(day) === selectedKey)) return;
    const todayVisible = visibleDays.find((day) => localKey(day) === todayKey);
    setSelectedKey(localKey(todayVisible ?? visibleDays[0] ?? cursor));
  }, [cursor, selectedKey, todayKey, visibleDays]);

  function openCreate(dateKey?: string) {
    setCreateDate(dateKey);
    setCreateOpen(true);
  }

  usePageActions(
    canCreate ? (
      <Button size="sm" onClick={() => openCreate()}>
        <Plus className="h-3.5 w-3.5" />
        Schedule Task
      </Button>
    ) : null,
    [canCreate],
  );

  function shift(direction: number) {
    if (view === "week") {
      setCursor(addDays(cursor, direction * 7));
      return;
    }
    setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + direction, 1));
  }

  const periodLabel =
    view === "week"
      ? `${visibleDays[0].toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${visibleDays[6].toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
      : cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  const agendaDays = visibleDays.filter((day) => (itemsByDay.get(localKey(day)) ?? []).length > 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 border-b border-border pb-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">{periodLabel}</h1>
            <p className="mt-0.5 text-xs text-muted">
              Suro Bharati Sangeet Kala Kendra · {deliverableCount} scheduled {deliverableCount === 1 ? "deliverable" : "deliverables"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-2 text-xs font-medium">
              <span className="text-muted">Project:</span>
              <NativeSelect className="h-7 w-[9.5rem] border-0 bg-transparent px-0 text-xs shadow-none focus:ring-0" value={projectId} onChange={(event) => setProjectId(event.target.value)} aria-label="Project">
                <option value="">All projects</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-2 text-xs font-medium">
              <span className="text-muted">Assignee:</span>
              <NativeSelect className="h-7 w-[8.5rem] border-0 bg-transparent px-0 text-xs shadow-none focus:ring-0" value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)} aria-label="Assignee">
                <option value="">All assignees</option>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 xl:justify-end">
          <div className="hidden items-center gap-3 text-[11px] text-muted sm:flex">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#1E40AF]" />Task</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" />Milestone</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--danger-dot)]" />Overdue</span>
          </div>
          <div className="inline-flex items-center rounded-md border border-border bg-card shadow-[var(--shadow-card)]">
            <button type="button" className="inline-flex h-8 items-center rounded-l-md border-r border-border px-2 text-muted hover:bg-secondary" aria-label={view === "week" ? "Previous week" : "Previous month"} onClick={() => shift(-1)}>
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" className="h-8 px-3 text-xs font-medium text-foreground hover:bg-secondary" onClick={() => { const today = new Date(); setCursor(today); setSelectedKey(localKey(today)); }}>
              Today
            </button>
            <button type="button" className="inline-flex h-8 items-center rounded-r-md border-l border-border px-2 text-muted hover:bg-secondary" aria-label={view === "week" ? "Next week" : "Next month"} onClick={() => shift(1)}>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="inline-flex items-center rounded-md border border-border bg-secondary p-0.5 text-xs">
            {(["month", "week", "agenda"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setView(item)}
                className={cn(
                  "h-7 rounded px-2.5 font-medium capitalize",
                  view === item ? "bg-card font-semibold text-foreground shadow-[var(--shadow-card)]" : "text-muted hover:text-foreground",
                )}
              >
                {item}
              </button>
            ))}
          </div>
          {canCreate ? (
            <Button size="sm" className="md:hidden" onClick={() => openCreate()}>
              <Plus className="h-3.5 w-3.5" />
              Schedule Task
            </Button>
          ) : null}
        </div>
      </div>

      {calendarQuery.isError ? <p className="text-sm text-danger">Calendar could not be loaded.</p> : null}
      {calendarQuery.isLoading && !calendarQuery.data ? <p className="text-sm text-muted">Loading calendar…</p> : null}

      <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-12">
        <div className={cn("flex flex-col rounded-xl border border-border bg-secondary/40 p-3", view === "agenda" ? "xl:col-span-12" : "xl:col-span-9")}>
          {view === "agenda" ? (
            <div className="flex flex-col gap-3">
              {agendaDays.length === 0 ? <p className="px-1 py-6 text-sm text-muted">No scheduled deliverables in this range.</p> : null}
              {agendaDays.map((day) => {
                const key = localKey(day);
                const items = itemsByDay.get(key) ?? [];
                return (
                  <section key={key} className="rounded-xl border border-border bg-card p-3 shadow-[var(--shadow-card)]">
                    <button type="button" className="mb-2 text-left text-sm font-semibold" onClick={() => setSelectedKey(key)}>
                      {day.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                      {key === todayKey ? " · Today" : ""}
                    </button>
                    <div className="flex flex-col gap-2">
                      {items.map((item) => (
                        <AgendaCard key={`${item.kind}-${item.id}`} item={item} onOpenTask={setTaskId} />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="flex min-w-[700px] flex-col gap-2">
                <div className="grid grid-cols-7 gap-2 px-0.5 text-center text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {weekdays.map((day) => (
                    <div key={day} className="py-1.5">{day}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-2">
                  {visibleDays.map((day) => {
                    const key = localKey(day);
                    const items = itemsByDay.get(key) ?? [];
                    const outside = view === "month" && day.getMonth() !== cursor.getMonth();
                    const today = key === todayKey;
                    const selected = key === selectedKey;
                    const visible = items.slice(0, 2);
                    const extra = items.length - visible.length;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedKey(key)}
                        className={cn(
                          "calendar-day flex min-h-[104px] flex-col gap-1 rounded-xl border p-2 text-left transition-colors",
                          outside ? "calendar-day-outside bg-secondary/50 text-muted" : "bg-card shadow-[var(--shadow-card)]",
                          today && "calendar-day-accent bg-primary-soft/60",
                          selected && !today && "calendar-day-accent",
                        )}
                      >
                        <span className="flex items-center justify-between">
                          {today ? (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-semibold tabular-nums text-white">{day.getDate()}</span>
                          ) : (
                            <span className={cn("text-[11px] tabular-nums", items.length ? "font-semibold text-foreground" : "font-medium text-muted")}>{day.getDate()}</span>
                          )}
                          {today ? <span className="text-[10px] font-semibold text-primary">Today</span> : null}
                        </span>
                        {visible.map((item) => (
                          <span
                            key={`${item.kind}-${item.id}`}
                            className={cn(
                              "truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium",
                              item.kind === "milestone" ? "bg-primary font-semibold text-white" : item.tone,
                            )}
                            onClick={(event) => {
                              event.stopPropagation();
                              setSelectedKey(key);
                              if (item.kind === "task") setTaskId(item.id);
                            }}
                          >
                            {item.title}
                          </span>
                        ))}
                        {extra > 0 ? <span className={cn("px-1 text-[10px] font-medium", today ? "font-semibold text-primary" : "text-muted")}>+{extra} more</span> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {view !== "agenda" ? (
          <aside aria-label="Selected Day Agenda" className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-secondary/40 p-4 xl:col-span-3">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">Selected Day</span>
                  <h2 className="mt-0.5 text-sm font-semibold text-foreground">
                    {selectedDate.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                    {selectedKey === todayKey ? " · Today" : ""}
                  </h2>
                </div>
                <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-semibold tabular-nums text-foreground">
                  {selectedItems.length} {selectedItems.length === 1 ? "item" : "items"}
                </span>
              </div>
              <div className="flex flex-col gap-2 text-xs">
                {selectedItems.length === 0 ? <p className="text-xs text-muted">Nothing scheduled for this day.</p> : null}
                {selectedItems.map((item) => (
                  <AgendaCard key={`${item.kind}-${item.id}`} item={item} onOpenTask={setTaskId} />
                ))}
              </div>
            </div>
            {canCreate ? (
              <button
                type="button"
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-border bg-card text-xs font-medium text-foreground shadow-[var(--shadow-card)] hover:bg-secondary"
                onClick={() => openCreate(selectedKey)}
              >
                <Plus className="h-3.5 w-3.5" />
                Add task for this day
              </button>
            ) : null}
          </aside>
        ) : null}
      </div>

      <LazyTaskDrawer taskId={taskId} onClose={() => setTaskId(null)} onChanged={() => { void invalidateTaskViews(); }} />
      {canCreate ? (
        <CreateTaskDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          projects={manageableProjects}
          defaultProjectId={projectId && manageableProjects.some((project) => project.id === projectId) ? projectId : manageableProjects[0]?.id}
          defaultDueDate={createDate}
          onCreated={() => { void invalidateTaskViews(); }}
        />
      ) : null}
    </div>
  );
}

function AgendaCard({ item, onOpenTask }: { item: AgendaItem; onOpenTask: (id: string) => void }) {
  if (item.kind === "milestone") {
    return (
      <Link href={`/projects/${item.id}`} className="calendar-card-milestone flex flex-col gap-1 rounded-lg border bg-primary-soft p-2.5">
        <span className="flex items-center justify-between gap-2">
          <span className="font-semibold text-primary">{item.title}</span>
          <span className="text-[10px] font-semibold text-primary">Milestone</span>
        </span>
        <span className="text-[11px] text-muted">{item.meta}</span>
      </Link>
    );
  }

  if (item.overdue) {
    return (
      <button type="button" className="calendar-card-overdue flex flex-col gap-1 rounded-lg border bg-[#FEF2F2]/70 p-2.5 text-left dark:bg-[#3F1D1D]/70" onClick={() => onOpenTask(item.id)}>
        <span className="flex items-center justify-between gap-2">
          <span className="font-semibold text-danger">{item.title.replace(/^Overdue: /, "")}</span>
          <span className="text-[10px] font-semibold text-danger">Overdue</span>
        </span>
        <span className="text-[11px] text-muted">{item.meta}</span>
      </button>
    );
  }

  return (
    <button type="button" className="flex flex-col gap-1 rounded-lg border border-border bg-card p-2.5 text-left shadow-[var(--shadow-card)]" onClick={() => onOpenTask(item.id)}>
      <span className="flex items-center justify-between gap-2">
        <span className="font-semibold text-foreground">{item.title}</span>
        <span className="h-2 w-2 shrink-0 rounded-full bg-[#1E40AF]" />
      </span>
      <span className="text-[11px] text-muted">{item.meta}</span>
    </button>
  );
}

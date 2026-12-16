import { DndContext, DragEndEvent, PointerSensor, useDraggable, useSensor, useSensors } from "@dnd-kit/core";
import { memo, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { KanbanColumn } from "@/components/kanban/kanban-column";
import { TaskCard, type TaskCardData } from "@/components/tasks/task-card";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { useApi } from "@/hooks/use-api";
import { invalidateTaskViews } from "@/lib/query-client";

const columns = [
  { id: "TODO", title: "To Do" },
  { id: "IN_PROGRESS", title: "In Progress" },
  { id: "UNDER_REVIEW", title: "Under Review" },
  { id: "COMPLETED", title: "Completed" },
];

type BoardTask = TaskCardData & { status: string };

const ROW_HEIGHT = 176;

export function TaskBoard({
  tasks,
  setTasks,
  projects,
  canCreate,
  defaultProjectId,
  query = "",
  onOpen,
  onReload,
}: {
  tasks: BoardTask[];
  setTasks: React.Dispatch<React.SetStateAction<BoardTask[]>>;
  projects: { id: string; name: string; members?: { user: { id: string; name: string } }[] }[];
  canCreate: boolean;
  defaultProjectId?: string;
  query?: string;
  onOpen: (id: string) => void;
  onReload: () => Promise<void> | void;
}) {
  const { request } = useApi();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const [createOpen, setCreateOpen] = useState(false);
  const [createStatus, setCreateStatus] = useState("TODO");
  const pending = useRef(new Set<string>());

  const visibleTasks = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return tasks;
    return tasks.filter((task) => `${task.taskCode ?? ""} ${task.title}`.toLowerCase().includes(needle));
  }, [query, tasks]);
  const grouped = useMemo(() => Object.fromEntries(columns.map((column) => [column.id, visibleTasks.filter((task) => task.status === column.id)])), [visibleTasks]);

  async function moveTask(taskId: string, nextStatus: string) {
    const task = tasks.find((item) => item.id === taskId);
    if (!task || !nextStatus || task.status === nextStatus || pending.current.has(task.id)) return;
    const previous = tasks;
    pending.current.add(task.id);
    setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, status: nextStatus } : item)));
    try {
      if (nextStatus === "UNDER_REVIEW") {
        await request(`/api/tasks/${task.id}/submit-review`, { method: "POST" });
      } else {
        await request(`/api/tasks/${task.id}/status`, { method: "POST", body: JSON.stringify({ status: nextStatus }) });
      }
      toast.success("Task moved");
      void invalidateTaskViews();
    } catch (error) {
      setTasks(previous);
      toast.error(error instanceof Error ? error.message : "Could not move task");
    } finally {
      pending.current.delete(task.id);
    }
  }

  async function onDragEnd(event: DragEndEvent) {
    await moveTask(String(event.active.id), String(event.over?.id ?? ""));
  }

  return (
    <>
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-2 xl:gap-4">
          {columns.map((column) => (
            <KanbanColumn
              key={column.id}
              id={column.id}
              title={column.title}
              count={grouped[column.id].length}
              canAdd={canCreate}
              onAdd={() => {
                setCreateStatus(column.id);
                setCreateOpen(true);
              }}
            >
              <ColumnTasks tasks={grouped[column.id]} onOpen={onOpen} onStatusChange={moveTask} />
            </KanbanColumn>
          ))}
        </div>
      </DndContext>
      <CreateTaskDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        projects={projects}
        defaultProjectId={defaultProjectId}
        defaultStatus={createStatus}
        onCreated={onReload}
      />
    </>
  );
}

function ColumnTasks({ tasks, onOpen, onStatusChange }: { tasks: BoardTask[]; onOpen: (id: string) => void; onStatusChange: (id: string, status: string) => void }) {
  const [scrollTop, setScrollTop] = useState(0);
  const viewport = 560;

  if (tasks.length <= 40) {
    return (
      <div className="flex flex-col gap-2 overflow-y-auto pr-1">
        {tasks.map((task) => (
          <DraggableTask key={task.id} task={task} onOpen={onOpen} onStatusChange={onStatusChange} />
        ))}
      </div>
    );
  }

  const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 4);
  const visibleCount = Math.ceil(viewport / ROW_HEIGHT) + 8;
  const slice = tasks.slice(start, start + visibleCount);

  return (
    <div
      className="overflow-y-auto pr-1"
      style={{ maxHeight: viewport }}
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
    >
      <div className="relative" style={{ height: tasks.length * ROW_HEIGHT }}>
        {slice.map((task, index) => (
          <div key={task.id} className="absolute left-0 right-0" style={{ top: (start + index) * ROW_HEIGHT }}>
            <DraggableTask task={task} onOpen={onOpen} onStatusChange={onStatusChange} />
          </div>
        ))}
      </div>
    </div>
  );
}

const DraggableTask = memo(function DraggableTask({ task, onOpen, onStatusChange }: { task: BoardTask; onOpen: (id: string) => void; onStatusChange: (id: string, status: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;
  return (
    <div ref={setNodeRef} style={style} className={isDragging ? "shrink-0 opacity-70" : "shrink-0"} {...listeners} {...attributes}>
      <TaskCard task={task} onOpen={() => onOpen(task.id)} onStatusChange={(status) => onStatusChange(task.id, status)} />
    </div>
  );
});

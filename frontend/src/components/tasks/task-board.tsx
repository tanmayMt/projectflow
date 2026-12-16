import { DndContext, DragEndEvent, PointerSensor, useDraggable, useSensor, useSensors } from "@dnd-kit/core";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { KanbanColumn } from "@/components/kanban/kanban-column";
import { TaskCard, type TaskCardData } from "@/components/tasks/task-card";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { useApi } from "@/hooks/use-api";

const columns = [
  { id: "TODO", title: "To Do" },
  { id: "IN_PROGRESS", title: "In Progress" },
  { id: "UNDER_REVIEW", title: "Under Review" },
  { id: "COMPLETED", title: "Completed" },
];

type BoardTask = TaskCardData & { status: string };

export function TaskBoard({
  tasks,
  setTasks,
  projects,
  canCreate,
  defaultProjectId,
  onOpen,
  onReload,
}: {
  tasks: BoardTask[];
  setTasks: React.Dispatch<React.SetStateAction<BoardTask[]>>;
  projects: { id: string; name: string; members?: { user: { id: string; name: string } }[] }[];
  canCreate: boolean;
  defaultProjectId?: string;
  onOpen: (id: string) => void;
  onReload: () => Promise<void>;
}) {
  const { request } = useApi();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const [createOpen, setCreateOpen] = useState(false);
  const [createStatus, setCreateStatus] = useState("TODO");

  const grouped = useMemo(() => Object.fromEntries(columns.map((column) => [column.id, tasks.filter((task) => task.status === column.id)])), [tasks]);

  async function onDragEnd(event: DragEndEvent) {
    const task = tasks.find((item) => item.id === event.active.id);
    const nextStatus = String(event.over?.id ?? "");
    if (!task || !nextStatus || task.status === nextStatus) return;
    const previous = tasks;
    setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, status: nextStatus } : item)));
    try {
      if (nextStatus === "UNDER_REVIEW") {
        await request(`/api/tasks/${task.id}/submit-review`, { method: "POST" });
      } else {
        await request(`/api/tasks/${task.id}/status`, { method: "POST", body: JSON.stringify({ status: nextStatus }) });
      }
      toast.success("Task moved");
      await onReload();
    } catch (error) {
      setTasks(previous);
      toast.error(error instanceof Error ? error.message : "Could not move task");
    }
  }

  return (
    <>
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-2">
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
              {grouped[column.id].map((task) => (
                <DraggableTask key={task.id} task={task} onOpen={() => onOpen(task.id)} />
              ))}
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

function DraggableTask({ task, onOpen }: { task: BoardTask; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;
  return (
    <div ref={setNodeRef} style={style} className={isDragging ? "opacity-70" : undefined} {...listeners} {...attributes}>
      <TaskCard task={task} onOpen={onOpen} />
    </div>
  );
}

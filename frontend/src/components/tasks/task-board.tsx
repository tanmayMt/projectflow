import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  MeasuringStrategy,
  MouseSensor,
  TouchSensor,
  closestCorners,
  pointerWithin,
  useDraggable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DropAnimation,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { KanbanColumn } from "@/components/kanban/kanban-column";
import { TaskCard, type TaskCardData } from "@/components/tasks/task-card";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { useApi } from "@/hooks/use-api";
import { invalidateTaskViews } from "@/lib/query-client";
import { statusLabel } from "@/lib/utils";
import { cn } from "@/lib/utils";

const columns = [
  { id: "TODO", title: "To Do" },
  { id: "IN_PROGRESS", title: "In Progress" },
  { id: "UNDER_REVIEW", title: "Under Review" },
  { id: "COMPLETED", title: "Completed" },
];

const columnIds = new Set(columns.map((column) => column.id));

type BoardTask = Omit<TaskCardData, "assignees"> & {
  status: string;
  project?: { id?: string; managerId?: string | null } | null;
  assignees?: { user: { id?: string; name: string } }[];
};

const ROW_HEIGHT = 176;
const DROP_MS = 180;

function pointerInRect(point: { x: number; y: number }, rect: { left: number; right: number; top: number; bottom: number }, pad = 8) {
  return point.x >= rect.left - pad && point.x <= rect.right + pad && point.y >= rect.top - pad && point.y <= rect.bottom + pad;
}

const boardCollision: CollisionDetection = (args) => {
  const pointerHits = pointerWithin(args);
  if (pointerHits.length) return pointerHits;
  if (args.pointerCoordinates) {
    const overColumn = args.droppableContainers.some((container) => {
      const data = container.data.current as { type?: string } | undefined;
      const rect = args.droppableRects.get(container.id);
      return data?.type === "column" && rect ? pointerInRect(args.pointerCoordinates!, rect) : false;
    });
    if (!overColumn) return [];
  }
  return closestCorners(args);
};

const columnKeyboardCoordinates: KeyboardCoordinateGetter = (event, { context, currentCoordinates }) => {
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.code)) return;
  const direction = event.code === "ArrowRight" || event.code === "ArrowDown" ? 1 : -1;
  const columnsInView = [...context.droppableContainers.values()]
    .flatMap((container) => {
      const data = container.data.current as { type?: string } | undefined;
      const rect = context.droppableRects.get(container.id);
      return data?.type === "column" && rect ? [rect] : [];
    })
    .sort((left, right) => left.left - right.left);
  if (!columnsInView.length) return;
  const collisionRect = context.collisionRect;
  const currentX = collisionRect ? collisionRect.left + collisionRect.width / 2 : currentCoordinates.x;
  let index = 0;
  let best = Number.POSITIVE_INFINITY;
  columnsInView.forEach((column, columnIndex) => {
    const distance = Math.abs(column.left + column.width / 2 - currentX);
    if (distance < best) {
      best = distance;
      index = columnIndex;
    }
  });
  const next = columnsInView[Math.max(0, Math.min(columnsInView.length - 1, index + direction))];
  const width = collisionRect?.width ?? 0;
  const height = collisionRect?.height ?? 0;
  return {
    x: next.left + Math.max(12, (next.width - width) / 2),
    y: Math.min(Math.max(next.top + 56, currentCoordinates.y), next.bottom - height - 12),
  };
};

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
  const { request, role, user } = useApi();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: columnKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    }),
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [createStatus, setCreateStatus] = useState("TODO");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState("");
  const [overlayWidth, setOverlayWidth] = useState<number>();
  const pending = useRef(new Set<string>());
  const suppressClick = useRef(false);
  const dropMeta = useRef({ valid: false, left: 0, top: 0 });
  const clearTimer = useRef<number | null>(null);

  const visibleTasks = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return tasks;
    return tasks.filter((task) => `${task.taskCode ?? ""} ${task.title}`.toLowerCase().includes(needle));
  }, [query, tasks]);
  const grouped = useMemo(() => Object.fromEntries(columns.map((column) => [column.id, visibleTasks.filter((task) => task.status === column.id)])), [visibleTasks]);
  const activeTask = activeId ? tasks.find((task) => task.id === activeId) ?? null : null;

  function canDragTask(task: BoardTask) {
    if (role === "ADMIN") return true;
    if (task.project?.managerId && task.project.managerId === user?.id) return true;
    return (task.assignees ?? []).some((assignee) => assignee.user.id === user?.id);
  }

  function canDropTask(task: BoardTask, nextStatus: string) {
    if (!canDragTask(task) || !columnIds.has(nextStatus)) return false;
    if (role === "TEAM_MEMBER" && nextStatus === "COMPLETED") return false;
    if (role === "TEAM_MEMBER" && nextStatus === "UNDER_REVIEW" && task.status !== "TODO" && task.status !== "IN_PROGRESS") return false;
    return true;
  }

  function dropStateFor(columnId: string): "idle" | "valid" | "invalid" {
    if (!activeTask || overColumn !== columnId) return "idle";
    if (activeTask.status === columnId) return "idle";
    return canDropTask(activeTask, columnId) ? "valid" : "invalid";
  }

  async function moveTask(taskId: string, nextStatus: string, silent = false) {
    const task = tasks.find((item) => item.id === taskId);
    if (!task || !nextStatus || task.status === nextStatus || pending.current.has(task.id)) return;
    if (!canDropTask(task, nextStatus)) {
      toast.error(
        role === "TEAM_MEMBER" && nextStatus === "COMPLETED"
          ? "Only managers or administrators can mark a task completed"
          : "You cannot move this task",
      );
      return;
    }
    const previousStatus = task.status;
    pending.current.add(task.id);
    setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, status: nextStatus } : item)));
    try {
      if (nextStatus === "UNDER_REVIEW" && role === "TEAM_MEMBER") {
        await request(`/api/tasks/${task.id}/submit-review`, { method: "POST" });
      } else {
        await request(`/api/tasks/${task.id}/status`, { method: "POST", body: JSON.stringify({ status: nextStatus }) });
      }
      if (!silent) toast.success("Task moved");
      void invalidateTaskViews();
    } catch (error) {
      setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, status: previousStatus } : item)));
      toast.error(error instanceof Error ? error.message : "Could not move task");
    } finally {
      pending.current.delete(task.id);
    }
  }

  function openTask(id: string) {
    if (suppressClick.current) return;
    onOpen(id);
  }

  function clearDrag() {
    if (clearTimer.current) window.clearTimeout(clearTimer.current);
    clearTimer.current = null;
    setActiveId(null);
    setOverColumn("");
    setOverlayWidth(undefined);
    document.body.classList.remove("board-dragging");
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 80);
  }

  function scheduleClearDrag() {
    if (clearTimer.current) window.clearTimeout(clearTimer.current);
    clearTimer.current = window.setTimeout(clearDrag, DROP_MS + 20);
  }

  function onDragStart(event: DragStartEvent) {
    const task = tasks.find((item) => item.id === String(event.active.id));
    if (!task || !canDragTask(task)) return;
    if (clearTimer.current) window.clearTimeout(clearTimer.current);
    suppressClick.current = true;
    dropMeta.current.valid = false;
    setActiveId(task.id);
    setOverlayWidth(event.active.rect.current.initial?.width);
    document.body.classList.add("board-dragging");
  }

  async function onDragEnd(event: DragEndEvent) {
    const taskId = String(event.active.id);
    const nextStatus = columnFromOver(event.over);
    const task = tasks.find((item) => item.id === taskId);
    dropMeta.current = {
      valid: Boolean(task && nextStatus && nextStatus !== task.status && canDropTask(task, nextStatus)),
      left: event.over?.rect.left ?? 0,
      top: event.over?.rect.top ?? 0,
    };
    setOverColumn("");
    document.body.classList.remove("board-dragging");
    scheduleClearDrag();
    if (!task || !nextStatus || task.status === nextStatus) return;
    await moveTask(taskId, nextStatus, true);
  }

  const dropAnimation: DropAnimation = async ({ dragOverlay, transform, active }) => {
    const node = dragOverlay.node;
    const easing = "cubic-bezier(0.2, 0, 0, 1)";
    if (!dropMeta.current.valid) {
      await node.animate(
        [{ transform: CSS.Transform.toString(transform) ?? "none" }, { transform: "none" }],
        { duration: 160, easing, fill: "forwards" },
      ).finished;
      return;
    }
    const finalTransform = {
      ...transform,
      x: dropMeta.current.left - active.rect.left + 12,
      y: dropMeta.current.top - active.rect.top + 56,
      scaleX: 1,
      scaleY: 1,
    };
    await node.animate(
      [
        { transform: CSS.Transform.toString(transform) ?? "none" },
        { transform: CSS.Transform.toString(finalTransform) ?? "none" },
      ],
      { duration: DROP_MS, easing, fill: "forwards" },
    ).finished;
  };

  useEffect(() => () => {
    if (clearTimer.current) window.clearTimeout(clearTimer.current);
    document.body.classList.remove("board-dragging");
  }, []);

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={boardCollision}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        autoScroll={{ threshold: { x: 0.14, y: 0.18 }, acceleration: 14 }}
        accessibility={{
          screenReaderInstructions: {
            draggable: "Press space to pick up a task. Use arrow keys to choose a column, space to drop, enter to open, and escape to cancel.",
          },
          announcements: {
            onDragStart: ({ active }) => {
              const task = tasks.find((item) => item.id === String(active.id));
              return task ? `Picked up ${task.title}` : "Picked up task";
            },
            onDragOver: ({ over }) => {
              const status = columnFromOver(over);
              return status ? `Over ${statusLabel[status] ?? status}` : "No column selected";
            },
            onDragEnd: ({ active, over }) => {
              const task = tasks.find((item) => item.id === String(active.id));
              const status = columnFromOver(over);
              if (!task || !status) return "Task move cancelled";
              if (task.status === status) return `${task.title} stayed in ${statusLabel[status] ?? status}`;
              return canDropTask(task, status)
                ? `${task.title} moved to ${statusLabel[status] ?? status}`
                : `${task.title} cannot move to ${statusLabel[status] ?? status}`;
            },
            onDragCancel: ({ active }) => {
              const task = tasks.find((item) => item.id === String(active.id));
              return task ? `Cancelled moving ${task.title}` : "Task move cancelled";
            },
          },
        }}
        onDragStart={onDragStart}
        onDragOver={(event) => setOverColumn(columnFromOver(event.over))}
        onDragCancel={clearDrag}
        onDragEnd={(event) => {
          void onDragEnd(event);
        }}
      >
        <div className="board-scroll flex gap-3 overflow-x-auto pb-2 xl:gap-4">
          {columns.map((column) => (
            <KanbanColumn
              key={column.id}
              id={column.id}
              title={column.title}
              count={grouped[column.id].length}
              canAdd={canCreate}
              boardDragging={Boolean(activeId)}
              dropState={dropStateFor(column.id)}
              onAdd={() => {
                setCreateStatus(column.id);
                setCreateOpen(true);
              }}
            >
              <ColumnTasks
                tasks={grouped[column.id]}
                activeId={activeId}
                canDragTask={canDragTask}
                onOpen={openTask}
                onStatusChange={moveTask}
              />
            </KanbanColumn>
          ))}
        </div>
        <DragOverlay dropAnimation={dropAnimation} zIndex={60}>
          {activeTask ? (
            <div style={{ width: overlayWidth }} className="pointer-events-none rotate-[0.6deg]">
              <TaskCard task={activeTask} onOpen={() => undefined} overlay />
            </div>
          ) : null}
        </DragOverlay>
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

function columnFromOver(over: DragEndEvent["over"]) {
  if (!over) return "";
  const data = over.data.current as { type?: string; status?: string } | undefined;
  if (data?.type === "column" && data.status) return data.status;
  const id = String(over.id);
  return columnIds.has(id) ? id : "";
}

function ColumnTasks({
  tasks,
  activeId,
  canDragTask,
  onOpen,
  onStatusChange,
}: {
  tasks: BoardTask[];
  activeId: string | null;
  canDragTask: (task: BoardTask) => boolean;
  onOpen: (id: string) => void;
  onStatusChange: (id: string, status: string) => void;
}) {
  const [scrollTop, setScrollTop] = useState(0);
  const viewport = 560;

  if (tasks.length <= 40) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
        {tasks.map((task) => (
          <DraggableTask key={task.id} task={task} dragging={activeId === task.id} canDrag={canDragTask(task)} onOpen={onOpen} onStatusChange={onStatusChange} />
        ))}
      </div>
    );
  }

  const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 4);
  const visibleCount = Math.ceil(viewport / ROW_HEIGHT) + 8;
  const sliceStart = start;
  const sliceEnd = start + visibleCount;
  const activeIndex = activeId ? tasks.findIndex((task) => task.id === activeId) : -1;
  const indexes = new Set<number>();
  for (let index = sliceStart; index < Math.min(tasks.length, sliceEnd); index += 1) indexes.add(index);
  if (activeIndex >= 0) indexes.add(activeIndex);
  const visibleIndexes = [...indexes].sort((a, b) => a - b);

  return (
    <div
      className="min-h-0 flex-1 overflow-y-auto pr-1"
      style={{ maxHeight: viewport }}
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
    >
      <div className="relative" style={{ height: tasks.length * ROW_HEIGHT }}>
        {visibleIndexes.map((index) => (
          <div key={tasks[index].id} className="absolute left-0 right-0" style={{ top: index * ROW_HEIGHT }}>
            <DraggableTask
              task={tasks[index]}
              dragging={activeId === tasks[index].id}
              canDrag={canDragTask(tasks[index])}
              onOpen={onOpen}
              onStatusChange={onStatusChange}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

const DraggableTask = memo(function DraggableTask({
  task,
  dragging,
  canDrag,
  onOpen,
  onStatusChange,
}: {
  task: BoardTask;
  dragging: boolean;
  canDrag: boolean;
  onOpen: (id: string) => void;
  onStatusChange: (id: string, status: string) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: task.id,
    disabled: !canDrag,
    data: { type: "task", status: task.status },
  });

  return (
    <div
      ref={setNodeRef}
      className={cn("shrink-0", canDrag && "board-draggable")}
      onKeyDown={
        canDrag
          ? (event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onOpen(task.id);
              }
            }
          : undefined
      }
      {...(canDrag ? listeners : {})}
      {...(canDrag ? attributes : {})}
    >
      <TaskCard
        task={task}
        dragging={isDragging || dragging}
        boardCard={canDrag}
        onOpen={() => onOpen(task.id)}
        onStatusChange={(status) => onStatusChange(task.id, status)}
      />
    </div>
  );
});

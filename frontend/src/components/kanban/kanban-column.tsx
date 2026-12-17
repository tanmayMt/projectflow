import { MoreHorizontal, Plus } from "lucide-react";
import { useDroppable } from "@dnd-kit/core";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const dots: Record<string, string> = {
  TODO: "bg-[var(--chart-todo)]",
  IN_PROGRESS: "bg-primary",
  UNDER_REVIEW: "bg-[var(--chart-review)]",
  COMPLETED: "bg-[var(--success-dot)]",
};

export function KanbanColumn({
  id,
  title,
  count,
  canAdd,
  onAdd,
  boardDragging = false,
  dropState = "idle",
  children,
}: {
  id: string;
  title: string;
  count: number;
  canAdd?: boolean;
  onAdd?: () => void;
  boardDragging?: boolean;
  dropState?: "idle" | "valid" | "invalid";
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id,
    data: { type: "column", status: id },
  });
  const activeDrop = isOver && dropState !== "idle" ? dropState : "idle";

  return (
    <section
      ref={setNodeRef}
      data-column={id}
      className={cn(
        "flex min-h-[28rem] w-[260px] shrink-0 flex-col rounded-xl border border-border bg-secondary p-3 transition-[border-color,box-shadow,background-color] duration-150 xl:w-auto xl:min-w-0 xl:flex-1",
        boardDragging && "border-dashed",
        activeDrop === "valid" && "border-primary bg-primary-soft/50 shadow-[var(--shadow-card)] ring-2 ring-primary/30",
        activeDrop === "invalid" && "border-[var(--danger-dot)] bg-[var(--danger-soft)]/70",
      )}
    >
      <header className="mb-3 flex items-center gap-2">
        <span className={cn("h-2 w-2 rounded-full", dots[id] ?? "bg-muted")} />
        <h2 className="text-sm font-semibold">{title}</h2>
        <span className="text-[12px] text-muted">{count}</span>
        <div className="ml-auto flex items-center">
          {canAdd ? (
            <Button type="button" variant="ghost" size="icon" onClick={onAdd} aria-label={`Add task to ${title}`}>
              <Plus className="h-4 w-4" />
            </Button>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" aria-label={`${title} column menu`}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canAdd ? <DropdownMenuItem onSelect={() => onAdd?.()}>Add task</DropdownMenuItem> : <DropdownMenuItem disabled>View only</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      <div className={cn("flex min-h-0 max-h-[calc(100vh-240px)] flex-1 flex-col", boardDragging && "min-h-[12rem]")}>
        {children}
        {boardDragging && count === 0 ? (
          <div
            className={cn(
              "mt-1 flex min-h-24 items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] px-3 text-center text-[12px] text-muted",
              activeDrop === "valid" && "border-primary bg-card text-foreground",
              activeDrop === "invalid" && "border-[var(--danger-dot)] text-danger",
            )}
          >
            {activeDrop === "invalid" ? "This task cannot move here" : "Drop task here"}
          </div>
        ) : null}
      </div>
    </section>
  );
}

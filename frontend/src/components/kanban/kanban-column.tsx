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
  children,
}: {
  id: string;
  title: string;
  count: number;
  canAdd?: boolean;
  onAdd?: () => void;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <section
      ref={setNodeRef}
      className={cn("flex min-h-[28rem] w-[260px] shrink-0 flex-col rounded-xl border border-border bg-secondary p-3 xl:w-auto xl:min-w-0 xl:flex-1", isOver && "ring-2 ring-primary/40")}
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
      <div className="flex min-h-0 max-h-[calc(100vh-240px)] flex-1 flex-col">{children}</div>
    </section>
  );
}

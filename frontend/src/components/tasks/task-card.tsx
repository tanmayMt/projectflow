import { memo } from "react";
import { MessageSquare, Paperclip } from "lucide-react";
import { PriorityBadge } from "@/components/ui/priority-badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { AvatarGroup } from "@/components/ui/avatar-group";
import { NativeSelect } from "@/components/ui/select";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";

export type TaskCardData = {
  id: string;
  taskCode?: string;
  title: string;
  description?: string;
  priority: string;
  status?: string;
  startDate?: string | null;
  dueDate?: string | null;
  progress?: number;
  overdue?: boolean;
  assignees?: { user: { name: string } }[];
  _count?: { comments?: number; attachments?: number };
};

export const TaskCard = memo(function TaskCard({
  task,
  onOpen,
  onStatusChange,
  className,
}: {
  task: TaskCardData;
  onOpen: () => void;
  onStatusChange?: (status: string) => void;
  className?: string;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      className={cn("task-card w-full cursor-pointer rounded-xl border border-border bg-card p-3 text-left shadow-[var(--shadow-card)] hover:border-primary/40", className)}
    >
      <div className="flex items-start justify-between gap-2">
        <PriorityBadge priority={task.priority} />
        {task.overdue ? <span className="text-[11px] font-medium text-danger">Overdue</span> : null}
      </div>
      <div className="mt-2">
        <AvatarGroup names={(task.assignees ?? []).map((item) => item.user.name)} />
      </div>
      <p className="mt-2 text-[15px] font-semibold leading-5">{task.title}</p>
      {task.description ? <p className="mt-1 line-clamp-2 text-[12px] text-muted">{task.description}</p> : null}
      <p className="mt-2 text-[12px] text-muted">
        {formatDate(task.startDate)} – {formatDate(task.dueDate)}
      </p>
      {typeof task.progress === "number" ? (
        <div className="mt-2">
          <ProgressBar value={task.progress} />
        </div>
      ) : null}
      <div className="mt-2 flex items-center gap-3 text-[12px] text-muted">
        <span className="inline-flex items-center gap-1">
          <MessageSquare className="h-3.5 w-3.5" />
          {task._count?.comments ?? 0}
        </span>
        <span className="inline-flex items-center gap-1">
          <Paperclip className="h-3.5 w-3.5" />
          {task._count?.attachments ?? 0}
        </span>
      </div>
      {onStatusChange && task.status ? (
        <div className="mt-2" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
          <NativeSelect aria-label={`Change status for ${task.title}`} value={task.status} onChange={(event) => onStatusChange(event.target.value)}>
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="UNDER_REVIEW">Under Review</option>
            <option value="COMPLETED">Completed</option>
          </NativeSelect>
        </div>
      ) : null}
    </div>
  );
});

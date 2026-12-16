import { lazy, Suspense } from "react";

const TaskDrawer = lazy(() => import("@/components/tasks/task-drawer").then((module) => ({ default: module.TaskDrawer })));

export function LazyTaskDrawer({
  taskId,
  onClose,
  onChanged,
}: {
  taskId: string | null;
  onClose: () => void;
  onChanged?: () => void;
}) {
  if (!taskId) return null;
  return (
    <Suspense fallback={null}>
      <TaskDrawer taskId={taskId} onClose={onClose} onChanged={onChanged} />
    </Suspense>
  );
}

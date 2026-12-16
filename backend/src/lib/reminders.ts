import { NotificationType, TaskStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { notifyUsers } from "./notify";

export function isOverdue(dueDate: Date | null | undefined, status: TaskStatus, now = new Date()) {
  if (!dueDate) return false;
  if (status === TaskStatus.COMPLETED) return false;
  return dueDate.getTime() < now.getTime();
}

export async function checkDeadlineReminders(userId?: string) {
  const now = new Date();
  const soon = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const todayKey = now.toISOString().slice(0, 10);

  const tasks = await prisma.task.findMany({
    where: {
      status: { not: TaskStatus.COMPLETED },
      dueDate: { not: null },
      ...(userId ? { assignees: { some: { userId } } } : {}),
    },
    include: { assignees: true, project: { select: { name: true } } },
  });

  for (const task of tasks) {
    if (!task.dueDate) continue;
    const assigneeIds = task.assignees.map((a) => a.userId);
    if (!assigneeIds.length) continue;

    if (task.dueDate < now) {
      await notifyUsers({
        userIds: assigneeIds,
        type: NotificationType.OVERDUE_REMINDER,
        title: "Overdue task",
        message: `${task.taskCode} “${task.title}” is overdue.`,
        projectId: task.projectId,
        taskId: task.id,
        href: `/tasks?task=${task.id}`,
        dedupeKey: `overdue:${task.id}:${todayKey}`,
      });
    } else if (task.dueDate <= soon) {
      await notifyUsers({
        userIds: assigneeIds,
        type: NotificationType.DEADLINE_REMINDER,
        title: "Upcoming deadline",
        message: `${task.taskCode} “${task.title}” is due soon.`,
        projectId: task.projectId,
        taskId: task.id,
        href: `/tasks?task=${task.id}`,
        dedupeKey: `deadline:${task.id}:${todayKey}`,
      });
    }
  }
}

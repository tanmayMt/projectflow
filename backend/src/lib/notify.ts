import { AccountStatus, NotificationType, Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export async function notifyUsers(input: {
  userIds: string[];
  type: NotificationType;
  title: string;
  message: string;
  projectId?: string | null;
  taskId?: string | null;
  href?: string;
  dedupeKey?: string;
  excludeUserId?: string;
}) {
  const unique = [...new Set(input.userIds)].filter((id) => id && id !== input.excludeUserId);
  if (!unique.length) return;

  const activeUsers = await prisma.user.findMany({
    where: { id: { in: unique }, status: AccountStatus.ACTIVE },
    select: { id: true },
  });
  const recipients = activeUsers.map((user) => user.id);
  if (!recipients.length) return;

  for (const userId of recipients) {
    const dedupeKey = input.dedupeKey ? `${input.dedupeKey}:${userId}` : `n:${userId}:${Date.now()}:${Math.random()}`;
    try {
      await prisma.notification.upsert({
        where: { userId_dedupeKey: { userId, dedupeKey } },
        update: {},
        create: {
          userId,
          type: input.type,
          title: input.title,
          message: input.message,
          projectId: input.projectId ?? undefined,
          taskId: input.taskId ?? undefined,
          href: input.href,
          dedupeKey,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") continue;
      throw error;
    }
  }
}

export async function notifyProjectAllocation(input: {
  userIds: string[];
  projectId: string;
  projectName: string;
  excludeUserId?: string;
  dedupeKey?: string;
}) {
  await notifyUsers({
    userIds: input.userIds,
    type: NotificationType.PROJECT_MEMBER_ADDED,
    title: "Added to a project",
    message: `You were added to ${input.projectName}.`,
    projectId: input.projectId,
    href: `/projects/${input.projectId}`,
    dedupeKey: input.dedupeKey ?? `project-member:${input.projectId}`,
    excludeUserId: input.excludeUserId,
  });
}

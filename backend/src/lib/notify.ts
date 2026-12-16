import { NotificationType } from "@prisma/client";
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

  await prisma.$transaction(
    unique.map((userId) =>
      prisma.notification.upsert({
        where: {
          userId_dedupeKey: {
            userId,
            dedupeKey: input.dedupeKey ? `${input.dedupeKey}:${userId}` : `n:${userId}:${Date.now()}:${Math.random()}`,
          },
        },
        update: {},
        create: {
          userId,
          type: input.type,
          title: input.title,
          message: input.message,
          projectId: input.projectId ?? undefined,
          taskId: input.taskId ?? undefined,
          href: input.href,
          dedupeKey: input.dedupeKey ? `${input.dedupeKey}:${userId}` : `n:${userId}:${Date.now()}:${Math.random()}`,
        },
      }),
    ),
  );
}

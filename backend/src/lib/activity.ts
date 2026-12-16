import { ActivityAction, Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export async function logActivity(input: {
  actorId: string;
  action: ActivityAction;
  entityType: string;
  entityId: string;
  summary: string;
  projectId?: string | null;
  taskId?: string | null;
  metadata?: Prisma.InputJsonValue;
}) {
  return prisma.activityLog.create({
    data: {
      actorId: input.actorId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary,
      projectId: input.projectId ?? undefined,
      taskId: input.taskId ?? undefined,
      metadata: input.metadata,
    },
  });
}

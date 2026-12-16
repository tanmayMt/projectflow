import { TaskStatus } from "@prisma/client";
import { prisma } from "./prisma";

export async function recomputeProjectProgress(projectId: string) {
  const tasks = await prisma.task.findMany({
    where: { projectId },
    select: { status: true },
  });
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === TaskStatus.COMPLETED).length;
  const progress = total === 0 ? 0 : Math.round((completed / total) * 100);
  await prisma.project.update({ where: { id: projectId }, data: { progress } });
  return progress;
}

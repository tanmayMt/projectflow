import { Router } from "express";
import { prisma } from "../lib/prisma";
import { ok } from "../lib/http";
import { requireAuth } from "../middleware/auth";
import { accessibleProjectIds, assertProjectAccess } from "../lib/permissions";
import { isOverdue } from "../lib/reminders";

export const calendarRouter = Router();
calendarRouter.use(requireAuth);

calendarRouter.get("/", async (req, res, next) => {
  try {
    const ids = await accessibleProjectIds(req.user!);
    const projectId = String(req.query.projectId ?? "");
    const assigneeId = String(req.query.assigneeId ?? "");
    const from = req.query.from ? new Date(String(req.query.from)) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const to = req.query.to ? new Date(String(req.query.to)) : new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0, 23, 59, 59);
    if (projectId) await assertProjectAccess(req.user!, projectId);

    const [tasks, projects] = await Promise.all([
      prisma.task.findMany({
        where: {
          ...(ids === "ALL" ? {} : { projectId: { in: ids } }),
          ...(projectId ? { projectId } : {}),
          ...(assigneeId ? { assignees: { some: { userId: assigneeId } } } : {}),
          OR: [
            { dueDate: { gte: from, lte: to } },
            { startDate: { gte: from, lte: to } },
          ],
        },
        select: {
          id: true,
          taskCode: true,
          title: true,
          status: true,
          priority: true,
          progress: true,
          startDate: true,
          dueDate: true,
          project: { select: { id: true, name: true } },
          assignees: { select: { user: { select: { id: true, name: true, image: true } } } },
        },
      }),
      prisma.project.findMany({
      where: {
        ...(ids === "ALL" ? {} : { id: { in: ids } }),
        ...(projectId ? { id: projectId } : {}),
        endDate: { gte: from, lte: to },
      },
      select: { id: true, name: true, projectCode: true, endDate: true, status: true, priority: true },
      }),
    ]);

    return ok(res, {
      tasks: tasks.map((t) => ({ ...t, overdue: isOverdue(t.dueDate, t.status) })),
      projectDeadlines: projects,
    });
  } catch (error) {
    next(error);
  }
});

calendarRouter.get("/timeline/:projectId", async (req, res, next) => {
  try {
    const projectId = String(req.params.projectId);
    await assertProjectAccess(req.user!, projectId);
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, name: true, startDate: true, endDate: true, status: true, progress: true },
    });
    const tasks = await prisma.task.findMany({
      where: { projectId },
      orderBy: { startDate: "asc" },
      select: {
        id: true,
        taskCode: true,
        title: true,
        startDate: true,
        dueDate: true,
        status: true,
        progress: true,
        priority: true,
      },
    });
    return ok(res, { project, tasks });
  } catch (error) {
    next(error);
  }
});

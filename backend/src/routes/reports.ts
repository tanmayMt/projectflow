import { Router } from "express";
import { TaskStatus } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { ok } from "../lib/http";
import { requireAuth } from "../middleware/auth";
import { accessibleProjectIds } from "../lib/permissions";
import { isOverdue } from "../lib/reminders";

export const reportsRouter = Router();
reportsRouter.use(requireAuth);

async function loadReportData(req: { user?: { id: string; role: never }; query: Record<string, unknown> } | any) {
  const ids = await accessibleProjectIds(req.user);
  const projectId = String(req.query.projectId ?? "");
  const from = req.query.from ? new Date(String(req.query.from)) : undefined;
  const to = req.query.to ? new Date(String(req.query.to)) : undefined;
  const projects = await prisma.project.findMany({
    where: {
      ...(ids === "ALL" ? {} : { id: { in: ids } }),
      ...(projectId ? { id: projectId } : {}),
    },
    select: {
      id: true,
      projectCode: true,
      name: true,
      status: true,
      progress: true,
      manager: { select: { name: true } },
    },
  });
  const projectIds = projects.map((p) => p.id);
  const tasks = await prisma.task.findMany({
    where: {
      projectId: { in: projectIds.length ? projectIds : ["__none__"] },
      ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
    },
    select: {
      projectId: true,
      taskCode: true,
      title: true,
      status: true,
      priority: true,
      dueDate: true,
      progress: true,
      completedAt: true,
      project: { select: { name: true, projectCode: true } },
      assignees: { select: { userId: true, user: { select: { id: true, name: true } } } },
    },
  });
  return { projects, tasks };
}

reportsRouter.get("/", async (req, res, next) => {
  try {
    const { projects, tasks } = await loadReportData(req);
    const now = new Date();
    const projectCompletion = projects.map((p) => ({
      id: p.id,
      projectCode: p.projectCode,
      name: p.name,
      manager: p.manager.name,
      status: p.status,
      progress: p.progress,
      taskCount: tasks.filter((t) => t.projectId === p.id).length,
      completed: tasks.filter((t) => t.projectId === p.id && t.status === TaskStatus.COMPLETED).length,
    }));
    const taskStatus = ["TODO", "IN_PROGRESS", "UNDER_REVIEW", "COMPLETED"].map((status) => ({
      status,
      count: tasks.filter((t) => t.status === status).length,
    }));
    const overdue = tasks
      .filter((t) => isOverdue(t.dueDate, t.status, now))
      .map((t) => ({
        taskCode: t.taskCode,
        title: t.title,
        project: t.project.name,
        dueDate: t.dueDate,
        priority: t.priority,
        assignees: t.assignees.map((a) => a.user.name).join(", "),
      }));
    const workloadMap = new Map<string, { name: string; total: number; completed: number; pending: number }>();
    for (const task of tasks) {
      for (const a of task.assignees) {
        const row = workloadMap.get(a.userId) ?? { name: a.user.name, total: 0, completed: 0, pending: 0 };
        row.total += 1;
        if (task.status === TaskStatus.COMPLETED) row.completed += 1;
        else row.pending += 1;
        workloadMap.set(a.userId, row);
      }
    }
    const priorityDistribution = ["LOW", "MEDIUM", "HIGH", "URGENT"].map((priority) => ({
      priority,
      count: tasks.filter((t) => t.priority === priority).length,
    }));

    const weekly: { label: string; completed: number }[] = [];
    for (let i = 7; i >= 0; i--) {
      const start = new Date();
      start.setDate(start.getDate() - i * 7);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(start.getDate() + 7);
      weekly.push({
        label: start.toISOString().slice(0, 10),
        completed: tasks.filter((t) => t.completedAt && t.completedAt >= start && t.completedAt < end).length,
      });
    }
    const monthly: { label: string; completed: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const start = new Date();
      start.setMonth(start.getMonth() - i, 1);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setMonth(start.getMonth() + 1);
      monthly.push({
        label: start.toLocaleString("en-IN", { month: "short", year: "numeric" }),
        completed: tasks.filter((t) => t.completedAt && t.completedAt >= start && t.completedAt < end).length,
      });
    }

    return ok(res, {
      projectCompletion,
      taskStatus,
      overdue,
      teamWorkload: [...workloadMap.values()],
      memberCompletion: [...workloadMap.values()].map((m) => ({
        name: m.name,
        completed: m.completed,
        total: m.total,
        rate: m.total ? Math.round((m.completed / m.total) * 100) : 0,
      })),
      priorityDistribution,
      weekly,
      monthly,
    });
  } catch (error) {
    next(error);
  }
});

reportsRouter.get("/export", async (req, res, next) => {
  try {
    const { tasks } = await loadReportData(req);
    const header = ["Task ID", "Title", "Project", "Status", "Priority", "Due Date", "Progress", "Assignees"];
    const rows = tasks.map((t) =>
      [
        t.taskCode,
        `"${t.title.replace(/"/g, '""')}"`,
        `"${t.project.name.replace(/"/g, '""')}"`,
        t.status,
        t.priority,
        t.dueDate ? t.dueDate.toISOString() : "",
        t.progress,
        `"${t.assignees.map((a) => a.user.name).join(", ")}"`,
      ].join(","),
    );
    const csv = [header.join(","), ...rows].join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=projectflow-report.csv");
    return res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
});

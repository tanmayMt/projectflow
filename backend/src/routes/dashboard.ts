import { Router } from "express";
import { ProjectStatus, TaskStatus } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { ok } from "../lib/http";
import { requireAuth } from "../middleware/auth";
import { accessibleProjectIds } from "../lib/permissions";
import { isOverdue } from "../lib/reminders";

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

dashboardRouter.get("/", async (req, res, next) => {
  try {
    const ids = await accessibleProjectIds(req.user!);
    const projectId = String(req.query.projectId ?? "");
    const memberId = String(req.query.memberId ?? "");
    const from = req.query.from ? new Date(String(req.query.from)) : undefined;
    const to = req.query.to ? new Date(String(req.query.to)) : undefined;

    const projectWhere = {
      archived: false,
      ...(ids === "ALL" ? {} : { id: { in: ids } }),
      ...(projectId ? { id: projectId } : {}),
    };
    const projects = await prisma.project.findMany({
      where: projectWhere,
      select: { id: true, name: true, projectCode: true, status: true, progress: true, endDate: true },
    });
    const projectIds = projects.map((p) => p.id);

    const taskWhere = {
      projectId: { in: projectIds.length ? projectIds : ["__none__"] },
      ...(memberId ? { assignees: { some: { userId: memberId } } } : {}),
      ...(from || to
        ? {
            createdAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
    };

    const tasks = await prisma.task.findMany({
      where: taskWhere,
      include: {
        assignees: { include: { user: { select: { id: true, name: true, image: true } } } },
        project: { select: { id: true, name: true } },
      },
    });

    const now = new Date();
    const completedTasks = tasks.filter((t) => t.status === TaskStatus.COMPLETED).length;
    const pendingTasks = tasks.filter((t) => t.status !== TaskStatus.COMPLETED).length;
    const overdueTasks = tasks.filter((t) => isOverdue(t.dueDate, t.status, now));
    const underReview = tasks.filter((t) => t.status === TaskStatus.UNDER_REVIEW).length;

    const memberIds = new Set<string>();
    const memberships = await prisma.projectMember.findMany({
      where: { projectId: { in: projectIds.length ? projectIds : ["__none__"] } },
      select: { userId: true },
    });
    memberships.forEach((m) => memberIds.add(m.userId));

    const statusDistribution = [
      { name: "To Do", key: "TODO", value: tasks.filter((t) => t.status === "TODO").length },
      { name: "In Progress", key: "IN_PROGRESS", value: tasks.filter((t) => t.status === "IN_PROGRESS").length },
      { name: "Under Review", key: "UNDER_REVIEW", value: tasks.filter((t) => t.status === "UNDER_REVIEW").length },
      { name: "Completed", key: "COMPLETED", value: completedTasks },
    ];

    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - 6);
    weekStart.setHours(0, 0, 0, 0);
    const weeklyCompletion = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(weekStart);
      day.setDate(weekStart.getDate() + i);
      const next = new Date(day);
      next.setDate(day.getDate() + 1);
      weeklyCompletion.push({
        date: day.toISOString().slice(0, 10),
        label: day.toLocaleDateString("en-IN", { weekday: "short" }),
        completed: tasks.filter((t) => t.completedAt && t.completedAt >= day && t.completedAt < next).length,
      });
    }

    const upcomingDeadlines = tasks
      .filter((t) => t.status !== TaskStatus.COMPLETED && t.dueDate && t.dueDate >= now)
      .sort((a, b) => (a.dueDate!.getTime() - b.dueDate!.getTime()))
      .slice(0, 8)
      .map((t) => ({
        id: t.id,
        taskCode: t.taskCode,
        title: t.title,
        dueDate: t.dueDate,
        priority: t.priority,
        project: t.project,
      }));

    const overdueList = overdueTasks.slice(0, 8).map((t) => ({
      id: t.id,
      taskCode: t.taskCode,
      title: t.title,
      dueDate: t.dueDate,
      priority: t.priority,
      project: t.project,
    }));

    const recentActivity = await prisma.activityLog.findMany({
      where: ids === "ALL" ? {} : { OR: [{ projectId: { in: projectIds } }, { actorId: req.user!.id }] },
      include: { actor: { select: { id: true, name: true, image: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    const myTasks = tasks
      .filter((t) => t.assignees.some((a) => a.userId === req.user!.id) && t.status !== TaskStatus.COMPLETED)
      .slice(0, 8);

    const workloadMap = new Map<string, { userId: string; name: string; image: string | null; total: number; completed: number; pending: number }>();
    for (const task of tasks) {
      for (const assignee of task.assignees) {
        const current = workloadMap.get(assignee.userId) ?? {
          userId: assignee.userId,
          name: assignee.user.name,
          image: assignee.user.image,
          total: 0,
          completed: 0,
          pending: 0,
        };
        current.total += 1;
        if (task.status === TaskStatus.COMPLETED) current.completed += 1;
        else current.pending += 1;
        workloadMap.set(assignee.userId, current);
      }
    }

    return ok(res, {
      cards: {
        totalProjects: projects.length,
        activeProjects: projects.filter((p) => p.status === ProjectStatus.IN_PROGRESS).length,
        totalTasks: tasks.length,
        completedTasks,
        pendingTasks,
        overdueTasks: overdueTasks.length,
        tasksUnderReview: underReview,
        teamMembers: memberIds.size,
      },
      statusDistribution,
      weeklyCompletion,
      projectProgress: projects.map((p) => ({
        id: p.id,
        name: p.name,
        projectCode: p.projectCode,
        progress: p.progress,
        status: p.status,
      })),
      upcomingDeadlines,
      overdueList,
      recentActivity,
      myTasks,
      teamWorkload: [...workloadMap.values()].sort((a, b) => b.pending - a.pending),
    });
  } catch (error) {
    next(error);
  }
});

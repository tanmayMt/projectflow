import { Router } from "express";
import { Prisma, ProjectStatus, TaskStatus } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { ok } from "../lib/http";
import { requireAuth } from "../middleware/auth";
import { accessibleProjectIds } from "../lib/permissions";
import { isOverdue } from "../lib/reminders";

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

const deadlineSelect = {
  id: true,
  taskCode: true,
  title: true,
  dueDate: true,
  priority: true,
  project: { select: { id: true, name: true } },
} as const;

dashboardRouter.get("/", async (req, res, next) => {
  try {
    const ids = await accessibleProjectIds(req.user!);
    const projectId = String(req.query.projectId ?? "");
    const memberId = String(req.query.memberId ?? "");
    const from = req.query.from ? new Date(String(req.query.from)) : undefined;
    const to = req.query.to ? new Date(String(req.query.to)) : undefined;

    const projectWhere: Prisma.ProjectWhereInput = {
      archived: false,
      ...(ids === "ALL" ? {} : { id: { in: ids } }),
      ...(projectId ? { id: projectId } : {}),
    };
    const projects = await prisma.project.findMany({
      where: projectWhere,
      select: { id: true, name: true, projectCode: true, status: true, progress: true, endDate: true },
    });
    const projectIds = projects.map((project) => project.id);
    const scopedIds = projectIds.length ? projectIds : ["__none__"];

    const taskWhere: Prisma.TaskWhereInput = {
      projectId: { in: scopedIds },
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

    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - 6);
    weekStart.setHours(0, 0, 0, 0);

    const [statusGroups, overdueCount, memberships, recentActivity, upcomingDeadlines, overdueTasks, myTasks, completedRecent, assigneeRows] = await Promise.all([
      prisma.task.groupBy({ by: ["status"], where: taskWhere, _count: { _all: true } }),
      prisma.task.count({
        where: { ...taskWhere, status: { not: TaskStatus.COMPLETED }, dueDate: { lt: now } },
      }),
      prisma.projectMember.findMany({
        where: { projectId: { in: scopedIds } },
        select: { userId: true },
      }),
      prisma.activityLog.findMany({
        where: ids === "ALL" ? {} : { OR: [{ projectId: { in: projectIds } }, { actorId: req.user!.id }] },
        select: {
          id: true,
          summary: true,
          createdAt: true,
          actor: { select: { id: true, name: true, image: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.task.findMany({
        where: { ...taskWhere, status: { not: TaskStatus.COMPLETED }, dueDate: { gte: now } },
        select: deadlineSelect,
        orderBy: { dueDate: "asc" },
        take: 8,
      }),
      prisma.task.findMany({
        where: { ...taskWhere, status: { not: TaskStatus.COMPLETED }, dueDate: { lt: now } },
        select: deadlineSelect,
        orderBy: { dueDate: "asc" },
        take: 8,
      }),
      prisma.task.findMany({
        where: { ...taskWhere, status: { not: TaskStatus.COMPLETED }, assignees: { some: { userId: req.user!.id } } },
        select: { id: true, title: true, status: true, taskCode: true },
        orderBy: { dueDate: "asc" },
        take: 8,
      }),
      prisma.task.findMany({
        where: { ...taskWhere, completedAt: { gte: weekStart } },
        select: { completedAt: true },
      }),
      prisma.taskAssignee.findMany({
        where: { task: taskWhere },
        select: {
          userId: true,
          user: { select: { id: true, name: true, image: true } },
          task: { select: { status: true } },
        },
      }),
    ]);

    const counts = Object.fromEntries(statusGroups.map((row) => [row.status, row._count._all])) as Record<string, number>;
    const completedTasks = counts.COMPLETED ?? 0;
    const totalTasks = statusGroups.reduce((sum, row) => sum + row._count._all, 0);
    const pendingTasks = totalTasks - completedTasks;
    const underReview = counts.UNDER_REVIEW ?? 0;
    const memberIds = new Set(memberships.map((membership) => membership.userId));

    const statusDistribution = [
      { name: "To Do", key: "TODO", value: counts.TODO ?? 0 },
      { name: "In Progress", key: "IN_PROGRESS", value: counts.IN_PROGRESS ?? 0 },
      { name: "Under Review", key: "UNDER_REVIEW", value: underReview },
      { name: "Completed", key: "COMPLETED", value: completedTasks },
    ];

    const weeklyCompletion = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(weekStart);
      day.setDate(weekStart.getDate() + i);
      const next = new Date(day);
      next.setDate(day.getDate() + 1);
      weeklyCompletion.push({
        date: day.toISOString().slice(0, 10),
        label: day.toLocaleDateString("en-IN", { weekday: "short" }),
        completed: completedRecent.filter((task) => task.completedAt && task.completedAt >= day && task.completedAt < next).length,
      });
    }

    const workloadMap = new Map<string, { userId: string; name: string; image: string | null; total: number; completed: number; pending: number }>();
    for (const row of assigneeRows) {
      const current = workloadMap.get(row.userId) ?? {
        userId: row.userId,
        name: row.user.name,
        image: row.user.image,
        total: 0,
        completed: 0,
        pending: 0,
      };
      current.total += 1;
      if (row.task.status === TaskStatus.COMPLETED) current.completed += 1;
      else current.pending += 1;
      workloadMap.set(row.userId, current);
    }

    return ok(res, {
      cards: {
        totalProjects: projects.length,
        activeProjects: projects.filter((project) => project.status === ProjectStatus.IN_PROGRESS).length,
        totalTasks,
        completedTasks,
        pendingTasks,
        overdueTasks: overdueCount,
        tasksUnderReview: underReview,
        teamMembers: memberIds.size,
      },
      statusDistribution,
      weeklyCompletion,
      projectProgress: projects.map((project) => ({
        id: project.id,
        name: project.name,
        projectCode: project.projectCode,
        progress: project.progress,
        status: project.status,
      })),
      upcomingDeadlines,
      overdueList: overdueTasks.map((task) => ({ ...task, overdue: isOverdue(task.dueDate, TaskStatus.TODO, now) })),
      recentActivity,
      myTasks,
      teamWorkload: [...workloadMap.values()].sort((a, b) => b.pending - a.pending),
    });
  } catch (error) {
    next(error);
  }
});

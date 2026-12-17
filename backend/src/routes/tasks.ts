import { Router } from "express";
import { z } from "zod";
import {
  AccountStatus,
  ActivityAction,
  NotificationType,
  Priority,
  Role,
  TaskStatus,
} from "@prisma/client";
import { prisma } from "../lib/prisma";
import { created, ok, pagination, param } from "../lib/http";
import { badRequest, forbidden, notFound } from "../lib/errors";
import { validate } from "../middleware/validate";
import { requireAuth } from "../middleware/auth";
import { sanitizeOptional, sanitizeText } from "../lib/sanitize";
import { logActivity } from "../lib/activity";
import { notifyProjectAllocation, notifyUsers } from "../lib/notify";
import { nextTaskCode } from "../lib/sequence";
import {
  accessibleProjectIds,
  assertAssignableUsers,
  assertProjectAccess,
  assertProjectManage,
  ensureProjectAssignees,
  isAdmin,
} from "../lib/permissions";
import { recomputeProjectProgress } from "../lib/progress";
import { isOverdue } from "../lib/reminders";
import { upload } from "../middleware/upload";
import { createSignedUrl, storeFile } from "../lib/storage";

export const tasksRouter = Router();
tasksRouter.use(requireAuth);

const taskInclude = {
  project: { select: { id: true, name: true, projectCode: true, managerId: true } },
  createdBy: { select: { id: true, name: true, email: true } },
  reviewedBy: { select: { id: true, name: true } },
  assignees: { include: { user: { select: { id: true, name: true, email: true, image: true } } } },
  subtasks: { orderBy: { order: "asc" as const } },
  attachments: true,
  _count: { select: { comments: true, attachments: true } },
} as const;

const taskListSelect = {
  id: true,
  taskCode: true,
  title: true,
  description: true,
  projectId: true,
  startDate: true,
  dueDate: true,
  priority: true,
  status: true,
  progress: true,
  project: { select: { id: true, name: true, projectCode: true, managerId: true } },
  assignees: { select: { user: { select: { id: true, name: true, email: true, image: true } } } },
  _count: { select: { comments: true, attachments: true } },
} as const;

function withOverdue<T extends { dueDate: Date | null; status: TaskStatus }>(task: T) {
  return { ...task, overdue: isOverdue(task.dueDate, task.status) };
}

tasksRouter.get("/", async (req, res, next) => {
  try {
    const boardView = String(req.query.view ?? "") === "board";
    const { page, pageSize, skip, take } = pagination(req.query as Record<string, unknown>, boardView ? 300 : 100);
    const ids = await accessibleProjectIds(req.user!);
    const q = String(req.query.q ?? "").trim();
    const projectId = String(req.query.projectId ?? "");
    const status = req.query.status as TaskStatus | undefined;
    const priority = req.query.priority as Priority | undefined;
    const assigneeId = String(req.query.assigneeId ?? "");
    const mine = String(req.query.mine ?? "") === "true";
    const overdue = String(req.query.overdue ?? "") === "true";
    const sort = String(req.query.sort ?? "dueDate");
    const order = String(req.query.order ?? "asc") === "desc" ? "desc" : "asc";

    if (projectId) await assertProjectAccess(req.user!, projectId);

    const where = {
      ...(ids === "ALL" ? {} : { projectId: { in: ids } }),
      ...(projectId ? { projectId } : {}),
      ...(status ? { status } : {}),
      ...(priority ? { priority } : {}),
      ...(assigneeId ? { assignees: { some: { userId: assigneeId } } } : {}),
      ...(mine ? { assignees: { some: { userId: req.user!.id } } } : {}),
      ...(overdue ? { status: { not: TaskStatus.COMPLETED }, dueDate: { lt: new Date() } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" as const } },
              { taskCode: { contains: q, mode: "insensitive" as const } },
              { description: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const orderBy =
      sort === "priority" || sort === "status" || sort === "title" || sort === "updatedAt"
        ? { [sort]: order }
        : { dueDate: order as "asc" | "desc" };

    const [items, total] = await Promise.all([
      prisma.task.findMany({ where, select: taskListSelect, orderBy, skip, take }),
      prisma.task.count({ where }),
    ]);

    return ok(res, items.map(withOverdue), 200, { page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
  } catch (error) {
    next(error);
  }
});

const createSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().min(1),
  projectId: z.string().min(1),
  assigneeIds: z.array(z.string()).default([]),
  addMissingMembers: z.boolean().optional(),
  startDate: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  priority: z.nativeEnum(Priority).default(Priority.MEDIUM),
  status: z.nativeEnum(TaskStatus).optional(),
  estimatedHours: z.number().min(0).default(0),
  actualHours: z.number().min(0).default(0),
  progress: z.number().min(0).max(100).optional(),
});

tasksRouter.post("/", validate(createSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof createSchema>;
    await assertProjectAccess(req.user!, body.projectId);
    if (req.user!.role === Role.TEAM_MEMBER) {
      throw forbidden("Team members cannot create tasks");
    }
    await assertProjectManage(req.user!, body.projectId);

    const startDate = body.startDate ? new Date(body.startDate) : null;
    const dueDate = body.dueDate ? new Date(body.dueDate) : null;
    if (startDate && dueDate && dueDate < startDate) {
      throw badRequest("Task deadline cannot be earlier than the start date");
    }

    await assertAssignableUsers(req.user!, body.assigneeIds);
    const addedMembers = await ensureProjectAssignees(body.projectId, body.assigneeIds, Boolean(body.addMissingMembers));

    const taskCode = await nextTaskCode();
    const task = await prisma.$transaction(async (tx) => {
      return tx.task.create({
        data: {
          taskCode,
          title: sanitizeText(body.title),
          description: sanitizeText(body.description),
          projectId: body.projectId,
          createdById: req.user!.id,
          startDate,
          dueDate,
          priority: body.priority,
          status: body.status ?? TaskStatus.TODO,
          estimatedHours: body.estimatedHours,
          actualHours: body.actualHours,
          progress: body.progress ?? 0,
          assignees: { create: [...new Set(body.assigneeIds)].map((userId) => ({ userId })) },
        },
        include: taskInclude,
      });
    });

    await recomputeProjectProgress(task.projectId);
    await logActivity({
      actorId: req.user!.id,
      action: ActivityAction.TASK_CREATED,
      entityType: "Task",
      entityId: task.id,
      projectId: task.projectId,
      taskId: task.id,
      summary: `${req.user!.name} created task ${task.taskCode}`,
    });
    if (addedMembers.length) {
      const project = await prisma.project.findUnique({ where: { id: task.projectId }, select: { name: true } });
      await notifyProjectAllocation({
        userIds: addedMembers,
        projectId: task.projectId,
        projectName: project?.name ?? task.project.name,
        excludeUserId: req.user!.id,
      });
    }
    if (body.assigneeIds.length) {
      const assignment = await logActivity({
        actorId: req.user!.id,
        action: ActivityAction.TASK_ASSIGNED,
        entityType: "Task",
        entityId: task.id,
        projectId: task.projectId,
        taskId: task.id,
        summary: `${req.user!.name} assigned ${task.taskCode}`,
      });
      await notifyUsers({
        userIds: body.assigneeIds,
        type: NotificationType.TASK_ASSIGNED,
        title: "Task assigned",
        message: `You were assigned ${task.taskCode}: ${task.title}`,
        projectId: task.projectId,
        taskId: task.id,
        href: `/tasks?task=${task.id}`,
        dedupeKey: `task-assigned:${assignment.id}`,
        excludeUserId: req.user!.id,
      });
    }
    return created(res, withOverdue(task));
  } catch (error) {
    next(error);
  }
});

tasksRouter.get("/:id", async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const task = await prisma.task.findUnique({
      where: { id },
      include: {
        ...taskInclude,
        comments: {
          include: { author: { select: { id: true, name: true, image: true } }, replies: { include: { author: { select: { id: true, name: true, image: true } } } } },
          where: { parentId: null },
          orderBy: { createdAt: "asc" },
        },
        activityLogs: { include: { actor: { select: { id: true, name: true } } }, orderBy: { createdAt: "desc" }, take: 50 },
      },
    });
    if (!task) throw notFound("Task not found");
    await assertProjectAccess(req.user!, task.projectId);
    return ok(res, withOverdue(task));
  } catch (error) {
    next(error);
  }
});

const updateSchema = z.object({
  title: z.string().min(2).max(160).optional(),
  description: z.string().min(1).optional(),
  projectId: z.string().min(1).optional(),
  assigneeIds: z.array(z.string()).optional(),
  addMissingMembers: z.boolean().optional(),
  startDate: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  priority: z.nativeEnum(Priority).optional(),
  status: z.nativeEnum(TaskStatus).optional(),
  estimatedHours: z.number().min(0).optional(),
  actualHours: z.number().min(0).optional(),
  progress: z.number().min(0).max(100).optional(),
});

tasksRouter.patch("/:id", validate(updateSchema), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const existing = await prisma.task.findUnique({ where: { id }, include: { assignees: true } });
    if (!existing) throw notFound("Task not found");
    await assertProjectAccess(req.user!, existing.projectId);
    const body = req.body as z.infer<typeof updateSchema>;

    const isAssignee = existing.assignees.some((a) => a.userId === req.user!.id);
    let canManage = false;
    try {
      await assertProjectManage(req.user!, existing.projectId);
      canManage = true;
    } catch (error) {
      if (!isAssignee) throw error;
    }
    if (req.user!.role === Role.TEAM_MEMBER && !isAssignee) throw forbidden();
    if (body.assigneeIds) throw forbidden("Use task assignment to change assignees");

    const startDate = body.startDate === undefined ? existing.startDate : body.startDate ? new Date(body.startDate) : null;
    const dueDate = body.dueDate === undefined ? existing.dueDate : body.dueDate ? new Date(body.dueDate) : null;
    if (startDate && dueDate && dueDate < startDate) {
      throw badRequest("Task deadline cannot be earlier than the start date");
    }

    if (body.status && req.user!.role === Role.TEAM_MEMBER && body.status === TaskStatus.COMPLETED) {
      throw forbidden("Team members must submit tasks for review instead of marking them completed");
    }

    const task = await prisma.task.update({
      where: { id },
      data: {
        title: body.title ? sanitizeText(body.title) : undefined,
        description: body.description ? sanitizeText(body.description) : undefined,
        startDate: body.startDate === undefined ? undefined : startDate,
        dueDate: body.dueDate === undefined ? undefined : dueDate,
        priority: body.priority,
        status: canManage || isAssignee ? body.status : undefined,
        estimatedHours: canManage ? body.estimatedHours : undefined,
        actualHours: body.actualHours,
        progress: body.progress,
        completedAt: body.status === TaskStatus.COMPLETED ? new Date() : body.status ? null : undefined,
      },
      include: taskInclude,
    });

    if (body.status && body.status !== existing.status) {
      await logActivity({
        actorId: req.user!.id,
        action: ActivityAction.TASK_STATUS_CHANGED,
        entityType: "Task",
        entityId: task.id,
        projectId: task.projectId,
        taskId: task.id,
        summary: `${req.user!.name} changed ${task.taskCode} status to ${body.status}`,
        metadata: { from: existing.status, to: body.status },
      });
    } else {
      await logActivity({
        actorId: req.user!.id,
        action: ActivityAction.TASK_UPDATED,
        entityType: "Task",
        entityId: task.id,
        projectId: task.projectId,
        taskId: task.id,
        summary: `${req.user!.name} updated ${task.taskCode}`,
      });
    }
    const dueChanged =
      body.dueDate !== undefined &&
      (existing.dueDate?.getTime() ?? null) !== (task.dueDate?.getTime() ?? null);
    const priorityChanged = Boolean(body.priority && body.priority !== existing.priority);
    if (dueChanged || priorityChanged) {
      const changes = [
        dueChanged ? `deadline ${task.dueDate ? task.dueDate.toISOString().slice(0, 10) : "cleared"}` : null,
        priorityChanged ? `priority ${task.priority}` : null,
      ].filter(Boolean);
      await notifyUsers({
        userIds: [...existing.assignees.map((assignee) => assignee.userId), task.project.managerId],
        type: NotificationType.GENERAL,
        title: dueChanged && priorityChanged ? "Task deadline and priority updated" : dueChanged ? "Task deadline updated" : "Task priority updated",
        message: `${task.taskCode} ${changes.join(" and ")} changed.`,
        projectId: task.projectId,
        taskId: task.id,
        href: `/tasks?task=${task.id}`,
        dedupeKey: `task-change:${task.id}:${task.updatedAt.toISOString()}`,
        excludeUserId: req.user!.id,
      });
    }
    await recomputeProjectProgress(task.projectId);
    return ok(res, withOverdue(task));
  } catch (error) {
    next(error);
  }
});

tasksRouter.delete("/:id", async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) throw notFound("Task not found");
    await assertProjectManage(req.user!, task.projectId);
    await prisma.task.delete({ where: { id } });
    await recomputeProjectProgress(task.projectId);
    await logActivity({
      actorId: req.user!.id,
      action: ActivityAction.TASK_DELETED,
      entityType: "Task",
      entityId: id,
      projectId: task.projectId,
      summary: `${req.user!.name} deleted task ${task.taskCode}`,
    });
    return ok(res, { deleted: true });
  } catch (error) {
    next(error);
  }
});

const assignSchema = z.object({
  assigneeIds: z.array(z.string()).min(1),
  addMissingMembers: z.boolean().optional(),
});

tasksRouter.post("/:id/assign", validate(assignSchema), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const task = await prisma.task.findUnique({ where: { id }, include: { assignees: true } });
    if (!task) throw notFound("Task not found");
    await assertProjectManage(req.user!, task.projectId);
    const { assigneeIds, addMissingMembers } = req.body as z.infer<typeof assignSchema>;
    await assertAssignableUsers(req.user!, assigneeIds);
    const addedMembers = await ensureProjectAssignees(task.projectId, assigneeIds, Boolean(addMissingMembers));
    const previous = new Set(task.assignees.map((a) => a.userId));
    await prisma.$transaction([
      prisma.taskAssignee.deleteMany({ where: { taskId: id } }),
      ...[...new Set(assigneeIds)].map((userId) => prisma.taskAssignee.create({ data: { taskId: id, userId } })),
    ]);
    const updated = await prisma.task.findUnique({ where: { id }, include: taskInclude });
    const added = assigneeIds.filter((userId) => !previous.has(userId));
    const reassigned = previous.size > 0 && added.length > 0;
    if (addedMembers.length) {
      const project = await prisma.project.findUnique({ where: { id: task.projectId }, select: { name: true } });
      await notifyProjectAllocation({
        userIds: addedMembers,
        projectId: task.projectId,
        projectName: project?.name ?? "a project",
        excludeUserId: req.user!.id,
      });
    }
    const assignment = await logActivity({
      actorId: req.user!.id,
      action: reassigned ? ActivityAction.TASK_REASSIGNED : ActivityAction.TASK_ASSIGNED,
      entityType: "Task",
      entityId: id,
      projectId: task.projectId,
      taskId: id,
      summary: `${req.user!.name} ${reassigned ? "reassigned" : "assigned"} ${task.taskCode}`,
    });
    await notifyUsers({
      userIds: added,
      type: reassigned ? NotificationType.TASK_REASSIGNED : NotificationType.TASK_ASSIGNED,
      title: reassigned ? "Task reassigned" : "Task assigned",
      message: `You were assigned ${task.taskCode}: ${task.title}`,
      projectId: task.projectId,
      taskId: id,
      href: `/tasks?task=${id}`,
      dedupeKey: `task-assigned:${assignment.id}`,
      excludeUserId: req.user!.id,
    });
    return ok(res, withOverdue(updated!));
  } catch (error) {
    next(error);
  }
});

tasksRouter.post("/:id/status", validate(z.object({ status: z.nativeEnum(TaskStatus) })), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const { status } = req.body as { status: TaskStatus };
    const task = await prisma.task.findUnique({ where: { id }, include: { assignees: true, project: true } });
    if (!task) throw notFound("Task not found");
    await assertProjectAccess(req.user!, task.projectId);
    const isAssignee = task.assignees.some((a) => a.userId === req.user!.id);
    const canManage = isAdmin(req.user!) || task.project.managerId === req.user!.id;

    if (!canManage && !isAssignee) throw forbidden();
    if (!canManage && status === TaskStatus.COMPLETED) {
      throw forbidden("Only managers or administrators can mark a task completed");
    }
    if (!canManage && status === TaskStatus.UNDER_REVIEW) {
      throw forbidden("Submit the task for review using the review workflow");
    }

    const updated = await prisma.task.update({
      where: { id },
      data: {
        status,
        completedAt: status === TaskStatus.COMPLETED ? new Date() : null,
        progress: status === TaskStatus.COMPLETED ? 100 : task.progress,
      },
      include: taskInclude,
    });
    await recomputeProjectProgress(task.projectId);
    await logActivity({
      actorId: req.user!.id,
      action: ActivityAction.TASK_STATUS_CHANGED,
      entityType: "Task",
      entityId: id,
      projectId: task.projectId,
      taskId: id,
      summary: `${req.user!.name} moved ${task.taskCode} to ${status}`,
      metadata: { from: task.status, to: status },
    });
    return ok(res, withOverdue(updated));
  } catch (error) {
    next(error);
  }
});

tasksRouter.post("/:id/submit-review", async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const task = await prisma.task.findUnique({ where: { id }, include: { assignees: true, project: true } });
    if (!task) throw notFound("Task not found");
    await assertProjectAccess(req.user!, task.projectId);
    const isAssignee = task.assignees.some((a) => a.userId === req.user!.id);
    if (!isAssignee && !isAdmin(req.user!) && task.project.managerId !== req.user!.id) throw forbidden();
    if (task.status !== TaskStatus.IN_PROGRESS && task.status !== TaskStatus.TODO) {
      throw badRequest("Only tasks that are in progress can be submitted for review");
    }
    const updated = await prisma.task.update({
      where: { id },
      data: { status: TaskStatus.UNDER_REVIEW, progress: Math.max(task.progress, 90) },
      include: taskInclude,
    });
    await logActivity({
      actorId: req.user!.id,
      action: ActivityAction.TASK_SUBMITTED_FOR_REVIEW,
      entityType: "Task",
      entityId: id,
      projectId: task.projectId,
      taskId: id,
      summary: `${req.user!.name} submitted ${task.taskCode} for review`,
    });
    const reviewerIds = [task.project.managerId];
    if (task.project.managerId === req.user!.id) {
      const admins = await prisma.user.findMany({
        where: { role: Role.ADMIN, status: AccountStatus.ACTIVE },
        select: { id: true },
      });
      reviewerIds.push(...admins.map((admin) => admin.id));
    }
    await notifyUsers({
      userIds: reviewerIds,
      type: NotificationType.TASK_SUBMITTED_FOR_REVIEW,
      title: "Task submitted for review",
      message: `${task.taskCode} “${task.title}” is waiting for review.`,
      projectId: task.projectId,
      taskId: id,
      href: `/tasks?task=${id}`,
      dedupeKey: `task-submit:${id}:${updated.updatedAt.toISOString()}`,
      excludeUserId: req.user!.id,
    });
    return ok(res, withOverdue(updated));
  } catch (error) {
    next(error);
  }
});

tasksRouter.post(
  "/:id/review",
  validate(z.object({ decision: z.enum(["APPROVE", "REJECT"]), feedback: z.string().optional() })),
  async (req, res, next) => {
    try {
      const id = param(req.params.id);
      const { decision, feedback } = req.body as { decision: "APPROVE" | "REJECT"; feedback?: string };
      const task = await prisma.task.findUnique({ where: { id }, include: { assignees: true, project: true } });
      if (!task) throw notFound("Task not found");
      await assertProjectManage(req.user!, task.projectId);
      if (task.status !== TaskStatus.UNDER_REVIEW) throw badRequest("Only tasks under review can be approved or rejected");
      if (decision === "REJECT" && !feedback?.trim()) throw badRequest("Feedback is required when requesting changes");

      const updated = await prisma.task.update({
        where: { id },
        data:
          decision === "APPROVE"
            ? {
                status: TaskStatus.COMPLETED,
                completedAt: new Date(),
                progress: 100,
                reviewedById: req.user!.id,
                reviewedAt: new Date(),
                reviewFeedback: sanitizeOptional(feedback) ?? "Approved",
              }
            : {
                status: TaskStatus.IN_PROGRESS,
                completedAt: null,
                reviewedById: req.user!.id,
                reviewedAt: new Date(),
                reviewFeedback: sanitizeText(feedback ?? ""),
              },
        include: taskInclude,
      });
      await recomputeProjectProgress(task.projectId);
      await logActivity({
        actorId: req.user!.id,
        action: decision === "APPROVE" ? ActivityAction.TASK_APPROVED : ActivityAction.TASK_REJECTED,
        entityType: "Task",
        entityId: id,
        projectId: task.projectId,
        taskId: id,
        summary:
          decision === "APPROVE"
            ? `${req.user!.name} approved ${task.taskCode}`
            : `${req.user!.name} requested changes on ${task.taskCode}`,
        metadata: { feedback },
      });
      await notifyUsers({
        userIds: task.assignees.map((a) => a.userId),
        type: decision === "APPROVE" ? NotificationType.TASK_APPROVED : NotificationType.TASK_REJECTED,
        title: decision === "APPROVE" ? "Task approved" : "Changes requested",
        message:
          decision === "APPROVE"
            ? `${task.taskCode} was approved and marked completed.`
            : `${task.taskCode} was returned to In Progress. ${feedback ?? ""}`,
        projectId: task.projectId,
        taskId: id,
        href: `/tasks?task=${id}`,
        dedupeKey: `task-review:${id}:${updated.reviewedAt?.toISOString() ?? updated.updatedAt.toISOString()}`,
        excludeUserId: req.user!.id,
      });
      return ok(res, withOverdue(updated));
    } catch (error) {
      next(error);
    }
  },
);

const subtaskSchema = z.object({ title: z.string().min(1), completed: z.boolean().optional() });

tasksRouter.post("/:id/subtasks", validate(subtaskSchema), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) throw notFound("Task not found");
    await assertProjectAccess(req.user!, task.projectId);
    const count = await prisma.subtask.count({ where: { taskId: id } });
    const subtask = await prisma.subtask.create({
      data: { taskId: id, title: sanitizeText((req.body as { title: string }).title), order: count },
    });
    await logActivity({
      actorId: req.user!.id,
      action: ActivityAction.SUBTASK_UPDATED,
      entityType: "Subtask",
      entityId: subtask.id,
      projectId: task.projectId,
      taskId: id,
      summary: `${req.user!.name} added a checklist item on ${task.taskCode}`,
    });
    return created(res, subtask);
  } catch (error) {
    next(error);
  }
});

tasksRouter.patch("/:id/subtasks/:subtaskId", validate(subtaskSchema.partial()), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const subtaskId = param(req.params.subtaskId);
    const task = await prisma.task.findUnique({ where: { id }, include: { subtasks: true } });
    if (!task) throw notFound("Task not found");
    await assertProjectAccess(req.user!, task.projectId);
    const body = req.body as { title?: string; completed?: boolean };
    const subtask = await prisma.subtask.update({
      where: { id: subtaskId },
      data: { title: body.title ? sanitizeText(body.title) : undefined, completed: body.completed },
    });
    const subtasks = await prisma.subtask.findMany({ where: { taskId: id } });
    if (subtasks.length) {
      const progress = Math.round((subtasks.filter((s) => s.completed).length / subtasks.length) * 100);
      await prisma.task.update({ where: { id }, data: { progress } });
    }
    return ok(res, subtask);
  } catch (error) {
    next(error);
  }
});

tasksRouter.delete("/:id/subtasks/:subtaskId", async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const subtaskId = param(req.params.subtaskId);
    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) throw notFound("Task not found");
    await assertProjectAccess(req.user!, task.projectId);
    await prisma.subtask.delete({ where: { id: subtaskId } });
    return ok(res, { deleted: true });
  } catch (error) {
    next(error);
  }
});

tasksRouter.get("/:id/attachments/:attachmentId/url", async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const attachmentId = param(req.params.attachmentId);
    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) throw notFound("Task not found");
    await assertProjectAccess(req.user!, task.projectId);
    const attachment = await prisma.taskAttachment.findFirst({ where: { id: attachmentId, taskId: id } });
    if (!attachment) throw notFound("Attachment not found");
    const url = await createSignedUrl(attachment.storageKey, 180);
    return ok(res, { url, mimeType: attachment.mimeType, fileName: attachment.fileName });
  } catch (error) {
    next(error);
  }
});

tasksRouter.post("/:id/attachments", upload.single("file"), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) throw notFound("Task not found");
    await assertProjectAccess(req.user!, task.projectId);
    if (!req.file) throw badRequest("A file is required");
    const storageKey = await storeFile(req.file, `tasks/${task.projectId}/${id}`);
    const attachment = await prisma.taskAttachment.create({
      data: {
        taskId: id,
        fileName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        storageKey,
        uploadedBy: req.user!.id,
      },
    });
    return created(res, attachment);
  } catch (error) {
    next(error);
  }
});

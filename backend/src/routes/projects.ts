import { Router } from "express";
import { z } from "zod";
import { ActivityAction, NotificationType, Priority, ProjectStatus, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { created, ok, pagination, param } from "../lib/http";
import { badRequest, forbidden, notFound } from "../lib/errors";
import { validate } from "../middleware/validate";
import { requireAuth, requireRoles } from "../middleware/auth";
import { sanitizeText } from "../lib/sanitize";
import { logActivity } from "../lib/activity";
import { notifyProjectAllocation, notifyUsers } from "../lib/notify";
import { nextProjectCode } from "../lib/sequence";
import {
  accessibleProjectIds,
  assertActiveProjectManager,
  assertAllocatableMembers,
  assertProjectAccess,
  assertProjectManage,
  isAdmin,
} from "../lib/permissions";
import { recomputeProjectProgress } from "../lib/progress";

export const projectsRouter = Router();
projectsRouter.use(requireAuth);

const projectInclude = {
  manager: { select: { id: true, name: true, email: true, image: true, role: true } },
  createdBy: { select: { id: true, name: true, email: true } },
  members: { include: { user: { select: { id: true, name: true, email: true, image: true, role: true, designation: true } } } },
  _count: { select: { tasks: true, documents: true, discussions: true } },
} as const;

projectsRouter.get("/", async (req, res, next) => {
  try {
    const { page, pageSize, skip, take } = pagination(req.query as Record<string, unknown>);
    const q = String(req.query.q ?? "").trim();
    const status = req.query.status as ProjectStatus | undefined;
    const priority = req.query.priority as Priority | undefined;
    const archived = String(req.query.archived ?? "false") === "true";
    const sort = String(req.query.sort ?? "updatedAt");
    const order = String(req.query.order ?? "desc") === "asc" ? "asc" : "desc";
    const ids = await accessibleProjectIds(req.user!);

    const where = {
      archived,
      ...(ids === "ALL" ? {} : { id: { in: ids } }),
      ...(status ? { status } : {}),
      ...(priority ? { priority } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { projectCode: { contains: q, mode: "insensitive" as const } },
              { description: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const orderBy =
      sort === "name" || sort === "endDate" || sort === "progress" || sort === "priority" || sort === "status"
        ? { [sort]: order }
        : { updatedAt: order as "asc" | "desc" };

    const [items, total] = await Promise.all([
      prisma.project.findMany({ where, include: projectInclude, orderBy, skip, take }),
      prisma.project.count({ where }),
    ]);
    const completed = await prisma.task.groupBy({
      by: ["projectId"],
      where: { projectId: { in: items.map((item) => item.id) }, status: "COMPLETED" },
      _count: { _all: true },
    });
    const completedByProject = new Map(completed.map((row) => [row.projectId, row._count._all]));
    return ok(
      res,
      items.map((item) => ({ ...item, completedTasks: completedByProject.get(item.id) ?? 0 })),
      200,
      { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    );
  } catch (error) {
    next(error);
  }
});

const createSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().min(2),
  managerId: z.string().min(1),
  memberIds: z.array(z.string()).default([]),
  startDate: z.string(),
  endDate: z.string(),
  priority: z.nativeEnum(Priority).default(Priority.MEDIUM),
  status: z.nativeEnum(ProjectStatus).default(ProjectStatus.PLANNING),
});

projectsRouter.post("/", requireRoles(Role.ADMIN, Role.PROJECT_MANAGER), validate(createSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof createSchema>;
    const startDate = new Date(body.startDate);
    const endDate = new Date(body.endDate);
    if (endDate < startDate) throw badRequest("Project end date cannot be earlier than the start date");

    await assertActiveProjectManager(body.managerId);
    if (req.user!.role === Role.PROJECT_MANAGER && body.managerId !== req.user!.id && !isAdmin(req.user!)) {
      throw forbidden("Project managers can assign themselves as manager");
    }
    await assertAllocatableMembers(body.memberIds.filter((userId) => userId !== body.managerId));

    const memberIds = [...new Set([body.managerId, ...body.memberIds])];
    const projectCode = await nextProjectCode();

    const project = await prisma.$transaction(async (tx) => {
      const createdProject = await tx.project.create({
        data: {
          projectCode,
          name: sanitizeText(body.name),
          description: sanitizeText(body.description),
          managerId: body.managerId,
          startDate,
          endDate,
          priority: body.priority,
          status: body.status,
          createdById: req.user!.id,
          members: { create: memberIds.map((userId) => ({ userId })) },
        },
        include: projectInclude,
      });
      return createdProject;
    });

    await logActivity({
      actorId: req.user!.id,
      action: ActivityAction.PROJECT_CREATED,
      entityType: "Project",
      entityId: project.id,
      projectId: project.id,
      summary: `${req.user!.name} created project ${project.name}`,
    });

    await notifyUsers({
      userIds: [project.managerId],
      type: NotificationType.PROJECT_MEMBER_ADDED,
      title: "Project assigned",
      message: `You were assigned as project manager for ${project.name}.`,
      projectId: project.id,
      href: `/projects/${project.id}`,
      dedupeKey: `project-manager:${project.id}`,
      excludeUserId: req.user!.id,
    });
    await notifyProjectAllocation({
      userIds: memberIds.filter((userId) => userId !== project.managerId),
      projectId: project.id,
      projectName: project.name,
      excludeUserId: req.user!.id,
    });

    return created(res, project);
  } catch (error) {
    next(error);
  }
});

projectsRouter.get("/:id", async (req, res, next) => {
  try {
    const id = param(req.params.id);
    await assertProjectAccess(req.user!, id);
    await recomputeProjectProgress(id);
    const project = await prisma.project.findUnique({ where: { id }, include: projectInclude });
    if (!project) throw notFound("Project not found");
    return ok(res, project);
  } catch (error) {
    next(error);
  }
});

const updateSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  description: z.string().min(2).optional(),
  managerId: z.string().min(1).optional(),
  memberIds: z.array(z.string()).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  priority: z.nativeEnum(Priority).optional(),
  status: z.nativeEnum(ProjectStatus).optional(),
  archived: z.boolean().optional(),
});

projectsRouter.patch("/:id", validate(updateSchema), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const managed = await assertProjectManage(req.user!, id);
    const body = req.body as z.infer<typeof updateSchema>;
    if (body.startDate && body.endDate && new Date(body.endDate) < new Date(body.startDate)) {
      throw badRequest("Project end date cannot be earlier than the start date");
    }
    const managerChanged = Boolean(body.managerId && body.managerId !== managed.managerId);
    if (body.managerId) {
      if (!isAdmin(req.user!)) throw forbidden("Only an administrator can reassign a project manager");
      await assertActiveProjectManager(body.managerId);
      await prisma.projectMember.upsert({
        where: { projectId_userId: { projectId: id, userId: body.managerId } },
        update: {},
        create: { projectId: id, userId: body.managerId },
      });
    }
    const project = await prisma.project.update({
      where: { id },
      data: {
        name: body.name ? sanitizeText(body.name) : undefined,
        description: body.description ? sanitizeText(body.description) : undefined,
        managerId: body.managerId,
        startDate: body.startDate ? new Date(body.startDate) : undefined,
        endDate: body.endDate ? new Date(body.endDate) : undefined,
        priority: body.priority,
        status: body.status,
        archived: body.archived,
      },
      include: projectInclude,
    });
    await logActivity({
      actorId: req.user!.id,
      action: body.archived ? ActivityAction.PROJECT_ARCHIVED : ActivityAction.PROJECT_UPDATED,
      entityType: "Project",
      entityId: project.id,
      projectId: project.id,
      summary: `${req.user!.name} updated project ${project.name}`,
    });
    if (managerChanged && body.managerId) {
      await notifyUsers({
        userIds: [body.managerId],
        type: NotificationType.PROJECT_MEMBER_ADDED,
        title: "Project assigned",
        message: `You were assigned as project manager for ${project.name}.`,
        projectId: project.id,
        href: `/projects/${project.id}`,
        dedupeKey: `project-manager:${project.id}:${body.managerId}:${managed.managerId}`,
        excludeUserId: req.user!.id,
      });
    }
    return ok(res, project);
  } catch (error) {
    next(error);
  }
});

projectsRouter.post("/:id/archive", async (req, res, next) => {
  try {
    const id = param(req.params.id);
    await assertProjectManage(req.user!, id);
    const project = await prisma.project.update({
      where: { id },
      data: { archived: true },
      include: projectInclude,
    });
    await logActivity({
      actorId: req.user!.id,
      action: ActivityAction.PROJECT_ARCHIVED,
      entityType: "Project",
      entityId: project.id,
      projectId: project.id,
      summary: `${req.user!.name} archived project ${project.name}`,
    });
    return ok(res, project);
  } catch (error) {
    next(error);
  }
});

projectsRouter.delete("/:id", requireRoles(Role.ADMIN, Role.PROJECT_MANAGER), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    await assertProjectManage(req.user!, id);
    const project = await prisma.project.findUnique({ where: { id }, select: { name: true } });
    if (!project) throw notFound("Project not found");
    await prisma.project.delete({ where: { id } });
    await logActivity({
      actorId: req.user!.id,
      action: ActivityAction.PROJECT_DELETED,
      entityType: "Project",
      entityId: id,
      summary: `${req.user!.name} deleted project ${project.name}`,
    });
    return ok(res, { deleted: true });
  } catch (error) {
    next(error);
  }
});

const memberSchema = z.object({ userId: z.string().min(1) });

projectsRouter.post("/:id/members", validate(memberSchema), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    await assertProjectManage(req.user!, id);
    const { userId } = req.body as z.infer<typeof memberSchema>;
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw notFound("User not found");
    await assertAllocatableMembers([userId]);
    const existing = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: id, userId } },
    });
    const member = await prisma.projectMember.upsert({
      where: { projectId_userId: { projectId: id, userId } },
      update: {},
      create: { projectId: id, userId },
      include: { user: { select: { id: true, name: true, email: true, image: true, role: true } } },
    });
    if (!existing) {
      const project = await prisma.project.findUnique({ where: { id }, select: { name: true } });
      await logActivity({
        actorId: req.user!.id,
        action: ActivityAction.PROJECT_MEMBER_ADDED,
        entityType: "ProjectMember",
        entityId: member.id,
        projectId: id,
        summary: `${req.user!.name} added ${user.name} to the project`,
      });
      await notifyProjectAllocation({
        userIds: [userId],
        projectId: id,
        projectName: project?.name ?? "a project",
        dedupeKey: `project-member:${member.id}`,
        excludeUserId: req.user!.id,
      });
    }
    return created(res, member);
  } catch (error) {
    next(error);
  }
});

projectsRouter.delete("/:id/members/:userId", async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const userId = param(req.params.userId);
    const project = await assertProjectManage(req.user!, id);
    if (project.managerId === userId) throw badRequest("The project manager cannot be removed from the project");
    await prisma.projectMember.delete({ where: { projectId_userId: { projectId: id, userId } } });
    await logActivity({
      actorId: req.user!.id,
      action: ActivityAction.PROJECT_MEMBER_REMOVED,
      entityType: "ProjectMember",
      entityId: userId,
      projectId: id,
      summary: `${req.user!.name} removed a member from the project`,
    });
    return ok(res, { removed: true });
  } catch (error) {
    next(error);
  }
});

import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { AccountStatus, ActivityAction, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { created, ok, pagination, param } from "../lib/http";
import { badRequest, forbidden, notFound } from "../lib/errors";
import { validate } from "../middleware/validate";
import { requireAuth, requireRoles } from "../middleware/auth";
import { sanitizeOptional, sanitizeText } from "../lib/sanitize";
import { logActivity } from "../lib/activity";
import { isAdmin } from "../lib/permissions";

export const usersRouter = Router();
usersRouter.use(requireAuth);

const userSelect = {
  id: true,
  email: true,
  name: true,
  image: true,
  role: true,
  designation: true,
  department: true,
  status: true,
  phone: true,
  bio: true,
  joinedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

usersRouter.get("/", async (req, res, next) => {
  try {
    const { page, pageSize, skip, take } = pagination(req.query as Record<string, unknown>);
    const q = String(req.query.q ?? "").trim();
    const role = req.query.role as Role | undefined;
    const status = req.query.status as AccountStatus | undefined;
    const department = String(req.query.department ?? "").trim();

    if (!isAdmin(req.user!) && req.user!.role !== Role.PROJECT_MANAGER) {
      // team members can list active colleagues for mentions and assignment visibility
    }

    const where = {
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
              { designation: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
      ...(role ? { role } : {}),
      ...(status ? { status } : {}),
      ...(department ? { department } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          ...userSelect,
          _count: { select: { memberships: true, assignments: true } },
        },
        orderBy: { name: "asc" },
        skip,
        take,
      }),
      prisma.user.count({ where }),
    ]);

    return ok(res, items, 200, { page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
  } catch (error) {
    next(error);
  }
});

usersRouter.get("/:id", async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        ...userSelect,
        memberships: {
          include: { project: { select: { id: true, name: true, projectCode: true, status: true, progress: true } } },
        },
        assignments: {
          include: {
            task: {
              select: {
                id: true,
                taskCode: true,
                title: true,
                status: true,
                priority: true,
                dueDate: true,
                projectId: true,
              },
            },
          },
        },
      },
    });
    if (!user) throw notFound("User not found");
    const assignedTasks = user.assignments.map((a) => a.task);
    const completedTasks = assignedTasks.filter((t) => t.status === "COMPLETED").length;
    const pendingTasks = assignedTasks.filter((t) => t.status !== "COMPLETED").length;
    return ok(res, {
      ...user,
      assignedProjects: user.memberships.map((m) => m.project),
      assignedTasks,
      completedTasks,
      pendingTasks,
    });
  } catch (error) {
    next(error);
  }
});

const createUserSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.nativeEnum(Role).optional(),
  designation: z.string().optional(),
  department: z.string().optional(),
  phone: z.string().optional(),
});

usersRouter.post("/", requireRoles(Role.ADMIN), validate(createUserSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof createUserSchema>;
    const email = body.email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw badRequest("Email already in use");
    const user = await prisma.user.create({
      data: {
        email,
        name: sanitizeText(body.name),
        passwordHash: await bcrypt.hash(body.password, 12),
        role: body.role ?? Role.TEAM_MEMBER,
        designation: sanitizeOptional(body.designation),
        department: sanitizeOptional(body.department),
        phone: sanitizeOptional(body.phone),
      },
      select: userSelect,
    });
    await logActivity({
      actorId: req.user!.id,
      action: ActivityAction.USER_CREATED,
      entityType: "User",
      entityId: user.id,
      summary: `${req.user!.name} created user ${user.name}`,
    });
    return created(res, user);
  } catch (error) {
    next(error);
  }
});

const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  designation: z.string().optional(),
  department: z.string().optional(),
  phone: z.string().optional(),
  bio: z.string().optional(),
  image: z.string().optional(),
  role: z.nativeEnum(Role).optional(),
  status: z.nativeEnum(AccountStatus).optional(),
});

usersRouter.patch("/:id", validate(updateUserSchema), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const body = req.body as z.infer<typeof updateUserSchema>;
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) throw notFound("User not found");

    const self = req.user!.id === id;
    if (!self && !isAdmin(req.user!)) throw forbidden();
    if ((body.role || body.status) && !isAdmin(req.user!)) {
      throw forbidden("Only administrators can change roles or account status");
    }
    if (self && body.role && body.role !== target.role) {
      throw forbidden("You cannot change your own role");
    }

    const user = await prisma.user.update({
      where: { id },
      data: {
        name: body.name ? sanitizeText(body.name) : undefined,
        designation: body.designation !== undefined ? sanitizeOptional(body.designation) : undefined,
        department: body.department !== undefined ? sanitizeOptional(body.department) : undefined,
        phone: body.phone !== undefined ? sanitizeOptional(body.phone) : undefined,
        bio: body.bio !== undefined ? sanitizeOptional(body.bio) : undefined,
        image: body.image,
        role: body.role,
        status: body.status,
      },
      select: userSelect,
    });

    if (body.role && body.role !== target.role) {
      await logActivity({
        actorId: req.user!.id,
        action: ActivityAction.USER_ROLE_CHANGED,
        entityType: "User",
        entityId: user.id,
        summary: `${req.user!.name} changed ${user.name}'s role to ${body.role}`,
        metadata: { from: target.role, to: body.role },
      });
    }
    if (body.status && body.status !== target.status) {
      await logActivity({
        actorId: req.user!.id,
        action: ActivityAction.USER_STATUS_CHANGED,
        entityType: "User",
        entityId: user.id,
        summary: `${req.user!.name} changed ${user.name}'s status to ${body.status}`,
        metadata: { from: target.status, to: body.status },
      });
    } else {
      await logActivity({
        actorId: req.user!.id,
        action: ActivityAction.USER_UPDATED,
        entityType: "User",
        entityId: user.id,
        summary: `${req.user!.name} updated ${user.name}'s profile`,
      });
    }

    return ok(res, user);
  } catch (error) {
    next(error);
  }
});

usersRouter.get("/:id/workload", async (req, res, next) => {
  try {
    const id = param(req.params.id);
    if (req.user!.id !== id && !isAdmin(req.user!) && req.user!.role !== Role.PROJECT_MANAGER) {
      throw forbidden();
    }
    const tasks = await prisma.task.findMany({
      where: { assignees: { some: { userId: id } } },
      select: { status: true, dueDate: true, estimatedHours: true, actualHours: true, priority: true },
    });
    return ok(res, {
      total: tasks.length,
      completed: tasks.filter((t) => t.status === "COMPLETED").length,
      inProgress: tasks.filter((t) => t.status === "IN_PROGRESS").length,
      underReview: tasks.filter((t) => t.status === "UNDER_REVIEW").length,
      todo: tasks.filter((t) => t.status === "TODO").length,
      overdue: tasks.filter((t) => t.status !== "COMPLETED" && t.dueDate && t.dueDate < new Date()).length,
      estimatedHours: tasks.reduce((sum, t) => sum + t.estimatedHours, 0),
      actualHours: tasks.reduce((sum, t) => sum + t.actualHours, 0),
    });
  } catch (error) {
    next(error);
  }
});

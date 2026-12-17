import { Router } from "express";
import { ActivityAction, Prisma, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { ok, pagination } from "../lib/http";
import { requireAuth, requireRoles } from "../middleware/auth";
import { accessibleProjectIds } from "../lib/permissions";

const CATEGORY_ACTIONS: Record<string, ActivityAction[]> = {
  task: [
    ActivityAction.TASK_CREATED,
    ActivityAction.TASK_UPDATED,
    ActivityAction.TASK_ASSIGNED,
    ActivityAction.TASK_REASSIGNED,
    ActivityAction.TASK_STATUS_CHANGED,
    ActivityAction.TASK_SUBMITTED_FOR_REVIEW,
    ActivityAction.TASK_APPROVED,
    ActivityAction.TASK_REJECTED,
    ActivityAction.TASK_DELETED,
    ActivityAction.SUBTASK_UPDATED,
    ActivityAction.COMMENT_ADDED,
    ActivityAction.PROGRESS_UPDATED,
  ],
  member: [
    ActivityAction.PROJECT_CREATED,
    ActivityAction.PROJECT_UPDATED,
    ActivityAction.PROJECT_ARCHIVED,
    ActivityAction.PROJECT_DELETED,
    ActivityAction.PROJECT_MEMBER_ADDED,
    ActivityAction.PROJECT_MEMBER_REMOVED,
    ActivityAction.USER_CREATED,
    ActivityAction.USER_UPDATED,
    ActivityAction.DISCUSSION_ADDED,
  ],
  document: [ActivityAction.DOCUMENT_UPLOADED, ActivityAction.DOCUMENT_RENAMED, ActivityAction.DOCUMENT_DELETED],
  security: [ActivityAction.USER_ROLE_CHANGED, ActivityAction.USER_STATUS_CHANGED, ActivityAction.PASSWORD_CHANGED],
};

function categoryFor(action: ActivityAction) {
  if (CATEGORY_ACTIONS.task.includes(action)) return "task";
  if (CATEGORY_ACTIONS.member.includes(action)) return "member";
  if (CATEGORY_ACTIONS.document.includes(action)) return "document";
  if (CATEGORY_ACTIONS.security.includes(action)) return "security";
  return "other";
}

export const activityRouter = Router();
activityRouter.use(requireAuth);

activityRouter.get("/", async (req, res, next) => {
  try {
    const { page, pageSize, skip, take } = pagination(req.query as Record<string, unknown>);
    const projectId = String(req.query.projectId ?? "");
    const ids = await accessibleProjectIds(req.user!);
    const where = {
      ...(projectId ? { projectId } : ids === "ALL" ? {} : { OR: [{ projectId: { in: ids } }, { actorId: req.user!.id }] }),
    };
    if (req.user!.role !== Role.ADMIN && String(req.query.scope ?? "") === "org") {
      // organisation-wide logs remain admin only
    }
    const adminScope = req.user!.role === Role.ADMIN && String(req.query.scope ?? "") === "org";
    const [items, total] = await Promise.all([
      prisma.activityLog.findMany({
        where: adminScope ? {} : where,
        include: {
          actor: { select: { id: true, name: true, image: true, role: true } },
          project: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.activityLog.count({ where: adminScope ? {} : where }),
    ]);
    return ok(res, items, 200, { page, pageSize, total });
  } catch (error) {
    next(error);
  }
});

activityRouter.get("/admin", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const { page, pageSize, skip, take } = pagination(req.query as Record<string, unknown>);
    const q = String(req.query.q ?? "").trim();
    const actorId = String(req.query.actorId ?? "").trim();
    const category = String(req.query.category ?? "all");
    const days = String(req.query.days ?? "all");
    const since = days === "7" || days === "30" ? new Date(Date.now() - Number(days) * 24 * 60 * 60 * 1000) : null;

    const baseWhere: Prisma.ActivityLogWhereInput = {
      ...(actorId ? { actorId } : {}),
      ...(since ? { createdAt: { gte: since } } : {}),
      ...(q
        ? {
            OR: [
              { summary: { contains: q, mode: "insensitive" } },
              { actor: { name: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    };
    const actions = CATEGORY_ACTIONS[category];
    const where: Prisma.ActivityLogWhereInput = actions ? { ...baseWhere, action: { in: actions } } : baseWhere;

    const [items, total, grouped] = await Promise.all([
      prisma.activityLog.findMany({
        where,
        include: { actor: { select: { id: true, name: true, image: true, role: true } }, project: { select: { id: true, name: true, projectCode: true } } },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.activityLog.count({ where }),
      prisma.activityLog.groupBy({ by: ["action"], where: baseWhere, _count: { _all: true } }),
    ]);

    const counts = { all: 0, task: 0, member: 0, document: 0, security: 0 };
    for (const row of grouped) {
      counts.all += row._count._all;
      const key = categoryFor(row.action);
      if (key !== "other") counts[key] += row._count._all;
    }

    return ok(res, items, 200, { page, pageSize, total, totalPages: Math.ceil(total / pageSize) || 1, counts });
  } catch (error) {
    next(error);
  }
});

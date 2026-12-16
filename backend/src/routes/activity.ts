import { Router } from "express";
import { Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { ok, pagination } from "../lib/http";
import { requireAuth, requireRoles } from "../middleware/auth";
import { accessibleProjectIds } from "../lib/permissions";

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
    const [items, total] = await Promise.all([
      prisma.activityLog.findMany({
        include: { actor: { select: { id: true, name: true, image: true, role: true } }, project: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.activityLog.count(),
    ]);
    return ok(res, items, 200, { page, pageSize, total });
  } catch (error) {
    next(error);
  }
});

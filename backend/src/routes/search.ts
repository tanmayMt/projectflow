import { Router } from "express";
import { prisma } from "../lib/prisma";
import { ok } from "../lib/http";
import { requireAuth } from "../middleware/auth";
import { accessibleProjectIds } from "../lib/permissions";

export const searchRouter = Router();
searchRouter.use(requireAuth);

searchRouter.get("/", async (req, res, next) => {
  try {
    const q = String(req.query.q ?? "").trim();
    if (q.length < 2) return ok(res, { projects: [], tasks: [], users: [], documents: [] });
    const ids = await accessibleProjectIds(req.user!);
    const projectFilter = ids === "ALL" ? {} : { id: { in: ids } };
    const taskFilter = ids === "ALL" ? {} : { projectId: { in: ids } };

    const [projects, tasks, users, documents] = await Promise.all([
      prisma.project.findMany({
        where: {
          ...projectFilter,
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { projectCode: { contains: q, mode: "insensitive" } },
          ],
        },
        take: 8,
        select: { id: true, name: true, projectCode: true, status: true },
      }),
      prisma.task.findMany({
        where: {
          ...taskFilter,
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { taskCode: { contains: q, mode: "insensitive" } },
          ],
        },
        take: 8,
        select: { id: true, title: true, taskCode: true, status: true, projectId: true },
      }),
      prisma.user.findMany({
        where: {
          OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }],
        },
        take: 8,
        select: { id: true, name: true, email: true, role: true },
      }),
      prisma.document.findMany({
        where: {
          ...(ids === "ALL" ? {} : { projectId: { in: ids } }),
          name: { contains: q, mode: "insensitive" },
        },
        take: 8,
        select: { id: true, name: true, projectId: true },
      }),
    ]);

    return ok(res, { projects, tasks, users, documents });
  } catch (error) {
    next(error);
  }
});

import { Router } from "express";
import { prisma } from "../lib/prisma";
import { ok, pagination, param } from "../lib/http";
import { notFound } from "../lib/errors";
import { requireAuth } from "../middleware/auth";
import { checkDeadlineReminders } from "../lib/reminders";

export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

notificationsRouter.get("/", async (req, res, next) => {
  try {
    const { page, pageSize, skip, take } = pagination(req.query as Record<string, unknown>);
    const unreadOnly = String(req.query.unread ?? "") === "true";
    const where = { userId: req.user!.id, ...(unreadOnly ? { read: false } : {}) };
    await checkDeadlineReminders(req.user!.id);
    const [items, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, skip, take }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId: req.user!.id, read: false } }),
    ]);
    return ok(res, items, 200, { page, pageSize, total, unreadCount });
  } catch (error) {
    next(error);
  }
});

notificationsRouter.post("/read-all", async (req, res, next) => {
  try {
    await prisma.notification.updateMany({ where: { userId: req.user!.id, read: false }, data: { read: true } });
    return ok(res, { read: true });
  } catch (error) {
    next(error);
  }
});

notificationsRouter.post("/:id/read", async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const notification = await prisma.notification.findUnique({ where: { id } });
    if (!notification || notification.userId !== req.user!.id) throw notFound("Notification not found");
    const updated = await prisma.notification.update({ where: { id }, data: { read: true } });
    return ok(res, updated);
  } catch (error) {
    next(error);
  }
});

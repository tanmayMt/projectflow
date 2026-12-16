import { Router } from "express";
import { z } from "zod";
import { ActivityAction, NotificationType, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { created, ok, param } from "../lib/http";
import { badRequest, forbidden, notFound } from "../lib/errors";
import { validate } from "../middleware/validate";
import { requireAuth } from "../middleware/auth";
import { sanitizeOptional, sanitizeText } from "../lib/sanitize";
import { accessibleProjectIds, assertProjectAccess, assertProjectManage } from "../lib/permissions";
import { logActivity } from "../lib/activity";
import { notifyUsers } from "../lib/notify";
import { upload } from "../middleware/upload";
import { storeFile } from "../lib/storage";

export const progressRouter = Router();
progressRouter.use(requireAuth);

progressRouter.get("/", async (req, res, next) => {
  try {
    const ids = await accessibleProjectIds(req.user!);
    const projectId = String(req.query.projectId ?? "");
    const taskId = String(req.query.taskId ?? "");
    if (projectId) await assertProjectAccess(req.user!, projectId);
    const items = await prisma.progressUpdate.findMany({
      where: {
        ...(ids === "ALL" ? {} : { projectId: { in: ids } }),
        ...(projectId ? { projectId } : {}),
        ...(taskId ? { taskId } : {}),
      },
      include: {
        author: { select: { id: true, name: true, image: true } },
        feedbackBy: { select: { id: true, name: true } },
        project: { select: { id: true, name: true, projectCode: true } },
        task: { select: { id: true, title: true, taskCode: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return ok(res, items);
  } catch (error) {
    next(error);
  }
});

const createSchema = z.object({
  projectId: z.string(),
  taskId: z.string().optional(),
  progress: z.number().min(0).max(100),
  completedWork: z.string().min(2),
  remainingWork: z.string().min(2),
  blockers: z.string().optional(),
  nextSteps: z.string().optional(),
});

progressRouter.post("/", validate(createSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof createSchema>;
    await assertProjectAccess(req.user!, body.projectId);
    if (body.taskId) {
      const task = await prisma.task.findUnique({ where: { id: body.taskId } });
      if (!task || task.projectId !== body.projectId) throw badRequest("Task does not belong to this project");
      await prisma.task.update({ where: { id: body.taskId }, data: { progress: body.progress } });
    }
    const update = await prisma.progressUpdate.create({
      data: {
        projectId: body.projectId,
        taskId: body.taskId,
        authorId: req.user!.id,
        progress: body.progress,
        completedWork: sanitizeText(body.completedWork),
        remainingWork: sanitizeText(body.remainingWork),
        blockers: sanitizeOptional(body.blockers),
        nextSteps: sanitizeOptional(body.nextSteps),
      },
      include: {
        author: { select: { id: true, name: true, image: true } },
        project: { select: { id: true, name: true, managerId: true } },
        task: { select: { id: true, title: true, taskCode: true } },
      },
    });
    await logActivity({
      actorId: req.user!.id,
      action: ActivityAction.PROGRESS_UPDATED,
      entityType: "ProgressUpdate",
      entityId: update.id,
      projectId: body.projectId,
      taskId: body.taskId,
      summary: `${req.user!.name} submitted a progress update`,
    });
    await notifyUsers({
      userIds: [update.project.managerId],
      type: NotificationType.GENERAL,
      title: "Progress update submitted",
      message: `${req.user!.name} submitted a progress update for ${update.project.name}.`,
      projectId: body.projectId,
      taskId: body.taskId,
      href: `/projects/${body.projectId}?tab=overview`,
      excludeUserId: req.user!.id,
    });
    return created(res, update);
  } catch (error) {
    next(error);
  }
});

progressRouter.post("/:id/attachment", upload.single("file"), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const update = await prisma.progressUpdate.findUnique({ where: { id } });
    if (!update) throw notFound("Progress update not found");
    await assertProjectAccess(req.user!, update.projectId);
    if (update.authorId !== req.user!.id) throw forbidden();
    if (!req.file) throw badRequest("A file is required");
    const storageKey = await storeFile(req.file, `progress/${update.projectId}`);
    const saved = await prisma.progressUpdate.update({
      where: { id },
      data: { attachmentKey: storageKey, attachmentName: req.file.originalname },
    });
    return ok(res, saved);
  } catch (error) {
    next(error);
  }
});

progressRouter.post("/:id/feedback", validate(z.object({ feedback: z.string().min(2) })), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const update = await prisma.progressUpdate.findUnique({ where: { id }, include: { project: true } });
    if (!update) throw notFound("Progress update not found");
    await assertProjectManage(req.user!, update.projectId);
    if (req.user!.role === Role.TEAM_MEMBER) throw forbidden();
    const saved = await prisma.progressUpdate.update({
      where: { id },
      data: {
        feedback: sanitizeText((req.body as { feedback: string }).feedback),
        feedbackById: req.user!.id,
        feedbackAt: new Date(),
      },
    });
    await notifyUsers({
      userIds: [update.authorId],
      type: NotificationType.PROGRESS_FEEDBACK,
      title: "Feedback on your progress update",
      message: `${req.user!.name} provided feedback on your progress update.`,
      projectId: update.projectId,
      taskId: update.taskId,
      href: `/projects/${update.projectId}`,
      excludeUserId: req.user!.id,
    });
    return ok(res, saved);
  } catch (error) {
    next(error);
  }
});

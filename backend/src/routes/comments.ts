import { Router } from "express";
import { z } from "zod";
import { ActivityAction, NotificationType } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { created, ok, param } from "../lib/http";
import { badRequest, forbidden, notFound } from "../lib/errors";
import { validate } from "../middleware/validate";
import { requireAuth } from "../middleware/auth";
import { sanitizeText } from "../lib/sanitize";
import { assertProjectAccess } from "../lib/permissions";
import { logActivity } from "../lib/activity";
import { notifyUsers } from "../lib/notify";
import { upload } from "../middleware/upload";
import { storeFile } from "../lib/storage";

export const commentsRouter = Router();
commentsRouter.use(requireAuth);

async function resolveMentions(content: string, projectId: string) {
  const matches = [...content.matchAll(/@([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|[A-Za-z][A-Za-z .'-]{1,60})/g)];
  if (!matches.length) return [] as string[];
  const members = await prisma.projectMember.findMany({
    where: { projectId },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  const ids = new Set<string>();
  for (const match of matches) {
    const token = match[1].trim().toLowerCase();
    const found = members.find(
      (m) => m.user.email.toLowerCase() === token || m.user.name.toLowerCase() === token || m.user.name.toLowerCase().startsWith(token),
    );
    if (found) ids.add(found.user.id);
  }
  return [...ids];
}

commentsRouter.get("/task/:taskId", async (req, res, next) => {
  try {
    const taskId = param(req.params.taskId);
    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (!task) throw notFound("Task not found");
    await assertProjectAccess(req.user!, task.projectId);
    const comments = await prisma.taskComment.findMany({
      where: { taskId, parentId: null },
      include: {
        author: { select: { id: true, name: true, image: true, email: true } },
        replies: {
          include: { author: { select: { id: true, name: true, image: true, email: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "asc" },
    });
    return ok(res, comments);
  } catch (error) {
    next(error);
  }
});

const commentSchema = z.object({
  taskId: z.string(),
  content: z.string().min(1).max(4000),
  parentId: z.string().optional(),
});

commentsRouter.post("/", validate(commentSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof commentSchema>;
    const task = await prisma.task.findUnique({ where: { id: body.taskId } });
    if (!task) throw notFound("Task not found");
    await assertProjectAccess(req.user!, task.projectId);
    const content = sanitizeText(body.content);
    const mentions = await resolveMentions(content, task.projectId);
    const comment = await prisma.taskComment.create({
      data: {
        taskId: body.taskId,
        authorId: req.user!.id,
        parentId: body.parentId,
        content,
        mentions,
      },
      include: { author: { select: { id: true, name: true, image: true, email: true } } },
    });

    await logActivity({
      actorId: req.user!.id,
      action: ActivityAction.COMMENT_ADDED,
      entityType: "TaskComment",
      entityId: comment.id,
      projectId: task.projectId,
      taskId: task.id,
      summary: `${req.user!.name} commented on ${task.taskCode}`,
    });

    if (body.parentId) {
      const parent = await prisma.taskComment.findUnique({ where: { id: body.parentId } });
      if (parent) {
        await notifyUsers({
          userIds: [parent.authorId],
          type: NotificationType.COMMENT_REPLY,
          title: "New reply",
          message: `${req.user!.name} replied to your comment on ${task.taskCode}.`,
          projectId: task.projectId,
          taskId: task.id,
          href: `/tasks?task=${task.id}`,
          excludeUserId: req.user!.id,
        });
      }
    }

    await notifyUsers({
      userIds: mentions,
      type: NotificationType.MENTION,
      title: "You were mentioned",
      message: `${req.user!.name} mentioned you on ${task.taskCode}.`,
      projectId: task.projectId,
      taskId: task.id,
      href: `/tasks?task=${task.id}`,
      excludeUserId: req.user!.id,
    });

    return created(res, comment);
  } catch (error) {
    next(error);
  }
});

commentsRouter.post("/:id/attachment", upload.single("file"), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const comment = await prisma.taskComment.findUnique({ where: { id }, include: { task: true } });
    if (!comment) throw notFound("Comment not found");
    await assertProjectAccess(req.user!, comment.task.projectId);
    if (comment.authorId !== req.user!.id) throw forbidden();
    if (!req.file) throw badRequest("A file is required");
    const storageKey = await storeFile(req.file, `comments/${comment.task.projectId}`);
    const updated = await prisma.taskComment.update({ where: { id }, data: { attachment: storageKey } });
    return ok(res, updated);
  } catch (error) {
    next(error);
  }
});

commentsRouter.patch("/:id", validate(z.object({ content: z.string().min(1) })), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const comment = await prisma.taskComment.findUnique({ where: { id } });
    if (!comment) throw notFound("Comment not found");
    if (comment.authorId !== req.user!.id) throw forbidden("You can only edit your own messages");
    const updated = await prisma.taskComment.update({
      where: { id },
      data: { content: sanitizeText((req.body as { content: string }).content), edited: true },
    });
    return ok(res, updated);
  } catch (error) {
    next(error);
  }
});

commentsRouter.delete("/:id", async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const comment = await prisma.taskComment.findUnique({ where: { id } });
    if (!comment) throw notFound("Comment not found");
    if (comment.authorId !== req.user!.id && req.user!.role !== "ADMIN") throw forbidden("You can only delete your own messages");
    await prisma.taskComment.delete({ where: { id } });
    return ok(res, { deleted: true });
  } catch (error) {
    next(error);
  }
});

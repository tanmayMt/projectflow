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
import { createSignedUrl, storeFile } from "../lib/storage";

export const discussionsRouter = Router();
discussionsRouter.use(requireAuth);

async function resolveMentions(content: string, projectId: string) {
  const matches = [...content.matchAll(/@([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|[A-Za-z][A-Za-z .'-]{1,60})/g)];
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

discussionsRouter.get("/project/:projectId", async (req, res, next) => {
  try {
    const projectId = param(req.params.projectId);
    await assertProjectAccess(req.user!, projectId);
    const since = req.query.since ? new Date(String(req.query.since)) : undefined;
    const discussions = await prisma.projectDiscussion.findMany({
      where: { projectId, parentId: null, ...(since ? { createdAt: { gt: since } } : {}) },
      include: {
        author: { select: { id: true, name: true, image: true, email: true } },
        replies: {
          include: { author: { select: { id: true, name: true, image: true, email: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: req.user!.id } },
    });
    const unread = membership
      ? await prisma.projectDiscussion.count({
          where: { projectId, createdAt: { gt: membership.lastReadAt }, authorId: { not: req.user!.id } },
        })
      : 0;

    return ok(res, { messages: discussions, unread, lastReadAt: membership?.lastReadAt ?? null });
  } catch (error) {
    next(error);
  }
});

discussionsRouter.post("/project/:projectId/read", async (req, res, next) => {
  try {
    const projectId = param(req.params.projectId);
    await assertProjectAccess(req.user!, projectId);
    await prisma.projectMember.upsert({
      where: { projectId_userId: { projectId, userId: req.user!.id } },
      update: { lastReadAt: new Date() },
      create: { projectId, userId: req.user!.id, lastReadAt: new Date() },
    });
    return ok(res, { read: true });
  } catch (error) {
    next(error);
  }
});

const discussionSchema = z.object({
  projectId: z.string(),
  content: z.string().min(1).max(4000),
  parentId: z.string().optional(),
});

discussionsRouter.post("/", validate(discussionSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof discussionSchema>;
    await assertProjectAccess(req.user!, body.projectId);
    const content = sanitizeText(body.content);
    const mentions = await resolveMentions(content, body.projectId);
    const discussion = await prisma.projectDiscussion.create({
      data: {
        projectId: body.projectId,
        authorId: req.user!.id,
        parentId: body.parentId,
        content,
        mentions,
      },
      include: { author: { select: { id: true, name: true, image: true, email: true } } },
    });
    await logActivity({
      actorId: req.user!.id,
      action: ActivityAction.DISCUSSION_ADDED,
      entityType: "ProjectDiscussion",
      entityId: discussion.id,
      projectId: body.projectId,
      summary: `${req.user!.name} posted in the project discussion`,
    });
    if (body.parentId) {
      const parent = await prisma.projectDiscussion.findUnique({ where: { id: body.parentId } });
      if (parent) {
        await notifyUsers({
          userIds: [parent.authorId],
          type: NotificationType.COMMENT_REPLY,
          title: "New discussion reply",
          message: `${req.user!.name} replied to your message.`,
          projectId: body.projectId,
          href: `/communication?project=${body.projectId}`,
          excludeUserId: req.user!.id,
        });
      }
    }
    await notifyUsers({
      userIds: mentions,
      type: NotificationType.MENTION,
      title: "You were mentioned",
      message: `${req.user!.name} mentioned you in a project discussion.`,
      projectId: body.projectId,
      href: `/communication?project=${body.projectId}`,
      excludeUserId: req.user!.id,
    });
    return created(res, discussion);
  } catch (error) {
    next(error);
  }
});

discussionsRouter.get("/:id/attachment-url", async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const discussion = await prisma.projectDiscussion.findUnique({ where: { id } });
    if (!discussion) throw notFound("Message not found");
    await assertProjectAccess(req.user!, discussion.projectId);
    if (!discussion.attachment) throw notFound("Attachment not found");
    const url = await createSignedUrl(discussion.attachment, 180);
    return ok(res, { url });
  } catch (error) {
    next(error);
  }
});

discussionsRouter.post("/:id/attachment", upload.single("file"), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const discussion = await prisma.projectDiscussion.findUnique({ where: { id } });
    if (!discussion) throw notFound("Message not found");
    await assertProjectAccess(req.user!, discussion.projectId);
    if (discussion.authorId !== req.user!.id) throw forbidden();
    if (!req.file) throw badRequest("A file is required");
    const storageKey = await storeFile(req.file, `discussions/${discussion.projectId}`);
    const updated = await prisma.projectDiscussion.update({ where: { id }, data: { attachment: storageKey } });
    return ok(res, updated);
  } catch (error) {
    next(error);
  }
});

discussionsRouter.patch("/:id", validate(z.object({ content: z.string().min(1) })), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const discussion = await prisma.projectDiscussion.findUnique({ where: { id } });
    if (!discussion) throw notFound("Message not found");
    if (discussion.authorId !== req.user!.id) throw forbidden("You can only edit your own messages");
    const updated = await prisma.projectDiscussion.update({
      where: { id },
      data: { content: sanitizeText((req.body as { content: string }).content), edited: true },
    });
    return ok(res, updated);
  } catch (error) {
    next(error);
  }
});

discussionsRouter.delete("/:id", async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const discussion = await prisma.projectDiscussion.findUnique({ where: { id } });
    if (!discussion) throw notFound("Message not found");
    if (discussion.authorId !== req.user!.id && req.user!.role !== "ADMIN") {
      throw forbidden("You can only delete your own messages");
    }
    await prisma.projectDiscussion.delete({ where: { id } });
    return ok(res, { deleted: true });
  } catch (error) {
    next(error);
  }
});

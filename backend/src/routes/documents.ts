import { Router } from "express";
import { z } from "zod";
import { ActivityAction, NotificationType, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { created, ok, param } from "../lib/http";
import { badRequest, forbidden, notFound } from "../lib/errors";
import { validate } from "../middleware/validate";
import { requireAuth } from "../middleware/auth";
import { sanitizeText } from "../lib/sanitize";
import { accessibleProjectIds, assertProjectAccess, assertProjectManage, isAdmin } from "../lib/permissions";
import { logActivity } from "../lib/activity";
import { notifyUsers } from "../lib/notify";
import { upload } from "../middleware/upload";
import { createSignedUrl, deleteStoredFile, storeFile, usingSupabase } from "../lib/storage";

export const documentsRouter = Router();
documentsRouter.use(requireAuth);

documentsRouter.get("/", async (req, res, next) => {
  try {
    const ids = await accessibleProjectIds(req.user!);
    const projectId = String(req.query.projectId ?? "");
    const folderId = String(req.query.folderId ?? "");
    const q = String(req.query.q ?? "").trim();
    const mimeType = String(req.query.mimeType ?? "");
    if (projectId) await assertProjectAccess(req.user!, projectId);

    const documents = await prisma.document.findMany({
      where: {
        ...(ids === "ALL" ? {} : { projectId: { in: ids } }),
        ...(projectId ? { projectId } : {}),
        ...(folderId ? { folderId } : folderId === "" && req.query.folderId === "root" ? { folderId: null } : {}),
        ...(mimeType ? { mimeType } : {}),
        ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
      },
      include: {
        uploader: { select: { id: true, name: true } },
        project: { select: { id: true, name: true, projectCode: true } },
        folder: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return ok(res, documents);
  } catch (error) {
    next(error);
  }
});

documentsRouter.get("/folders", async (req, res, next) => {
  try {
    const projectId = String(req.query.projectId ?? "");
    if (!projectId) throw badRequest("projectId is required");
    await assertProjectAccess(req.user!, projectId);
    const folders = await prisma.documentFolder.findMany({
      where: { projectId },
      orderBy: { name: "asc" },
    });
    return ok(res, folders);
  } catch (error) {
    next(error);
  }
});

documentsRouter.post("/folders", validate(z.object({ projectId: z.string(), name: z.string().min(1), parentId: z.string().optional() })), async (req, res, next) => {
  try {
    const body = req.body as { projectId: string; name: string; parentId?: string };
    await assertProjectAccess(req.user!, body.projectId);
    const folder = await prisma.documentFolder.create({
      data: { projectId: body.projectId, name: sanitizeText(body.name), parentId: body.parentId },
    });
    return created(res, folder);
  } catch (error) {
    next(error);
  }
});

documentsRouter.post("/", upload.single("file"), async (req, res, next) => {
  try {
    const projectId = String(req.body.projectId ?? "");
    const folderId = req.body.folderId ? String(req.body.folderId) : undefined;
    const name = String(req.body.name ?? req.file?.originalname ?? "");
    if (!projectId) throw badRequest("projectId is required");
    await assertProjectAccess(req.user!, projectId);
    if (!req.file) throw badRequest("A file is required");
    const storageKey = await storeFile(req.file, `projects/${projectId}`);
    const document = await prisma.document.create({
      data: {
        projectId,
        folderId,
        name: sanitizeText(name || req.file.originalname),
        fileName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        storageKey,
        uploadedBy: req.user!.id,
      },
      include: { uploader: { select: { id: true, name: true } }, project: { select: { id: true, name: true, managerId: true } } },
    });
    const members = await prisma.projectMember.findMany({ where: { projectId }, select: { userId: true } });
    await notifyUsers({
      userIds: members.map((m) => m.userId),
      type: NotificationType.DOCUMENT_UPLOADED,
      title: "Document uploaded",
      message: `${req.user!.name} uploaded ${document.name} to ${document.project.name}.`,
      projectId,
      href: `/documents?project=${projectId}`,
      excludeUserId: req.user!.id,
    });
    await logActivity({
      actorId: req.user!.id,
      action: ActivityAction.DOCUMENT_UPLOADED,
      entityType: "Document",
      entityId: document.id,
      projectId,
      summary: `${req.user!.name} uploaded document ${document.name}`,
      metadata: { storage: usingSupabase() ? "supabase" : "local-dev" },
    });
    return created(res, document);
  } catch (error) {
    next(error);
  }
});

documentsRouter.get("/:id/url", async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const document = await prisma.document.findUnique({ where: { id } });
    if (!document) throw notFound("Document not found");
    await assertProjectAccess(req.user!, document.projectId);
    const url = await createSignedUrl(document.storageKey, 180);
    return ok(res, { url, mimeType: document.mimeType, name: document.name, fileName: document.fileName });
  } catch (error) {
    next(error);
  }
});

documentsRouter.patch("/:id", validate(z.object({ name: z.string().min(1), folderId: z.string().nullable().optional() })), async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const document = await prisma.document.findUnique({ where: { id } });
    if (!document) throw notFound("Document not found");
    await assertProjectAccess(req.user!, document.projectId);
    if (document.uploadedBy !== req.user!.id && !isAdmin(req.user!) && req.user!.role !== Role.PROJECT_MANAGER) {
      throw forbidden("You cannot rename this document");
    }
    const body = req.body as { name: string; folderId?: string | null };
    const updated = await prisma.document.update({
      where: { id },
      data: { name: sanitizeText(body.name), folderId: body.folderId === undefined ? undefined : body.folderId },
    });
    await logActivity({
      actorId: req.user!.id,
      action: ActivityAction.DOCUMENT_RENAMED,
      entityType: "Document",
      entityId: id,
      projectId: document.projectId,
      summary: `${req.user!.name} renamed a document to ${updated.name}`,
    });
    return ok(res, updated);
  } catch (error) {
    next(error);
  }
});

documentsRouter.delete("/:id", async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const document = await prisma.document.findUnique({ where: { id } });
    if (!document) throw notFound("Document not found");
    if (document.uploadedBy !== req.user!.id) {
      await assertProjectManage(req.user!, document.projectId);
    } else {
      await assertProjectAccess(req.user!, document.projectId);
    }
    await deleteStoredFile(document.storageKey);
    await prisma.document.delete({ where: { id } });
    await logActivity({
      actorId: req.user!.id,
      action: ActivityAction.DOCUMENT_DELETED,
      entityType: "Document",
      entityId: id,
      projectId: document.projectId,
      summary: `${req.user!.name} deleted document ${document.name}`,
    });
    return ok(res, { deleted: true });
  } catch (error) {
    next(error);
  }
});

import { Role } from "@prisma/client";
import { prisma } from "./prisma";
import { forbidden, notFound } from "./errors";
import type { AuthUser } from "./tokens";

export function isAdmin(user: AuthUser) {
  return user.role === Role.ADMIN;
}

export function isManagerOrAdmin(user: AuthUser) {
  return user.role === Role.ADMIN || user.role === Role.PROJECT_MANAGER;
}

export async function getProjectOrThrow(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, managerId: true },
  });
  if (!project) throw notFound("Project not found");
  return project;
}

export async function assertProjectAccess(user: AuthUser, projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      managerId: true,
      members: { where: { userId: user.id }, select: { userId: true }, take: 1 },
    },
  });
  if (!project) throw notFound("Project not found");
  if (isAdmin(user) || project.managerId === user.id || project.members.length > 0) return project;
  throw forbidden("You do not have access to this project");
}

export async function assertProjectManage(user: AuthUser, projectId: string) {
  const project = await assertProjectAccess(user, projectId);
  if (isAdmin(user)) return project;
  if (user.role === Role.PROJECT_MANAGER && project.managerId === user.id) return project;
  throw forbidden("Only the assigned project manager or an administrator can manage this project");
}

export async function accessibleProjectIds(user: AuthUser): Promise<string[] | "ALL"> {
  if (isAdmin(user)) return "ALL";
  const [memberships, managed] = await Promise.all([
    prisma.projectMember.findMany({
      where: { userId: user.id },
      select: { projectId: true },
    }),
    prisma.project.findMany({
      where: { managerId: user.id },
      select: { id: true },
    }),
  ]);
  return [...new Set([...memberships.map((m) => m.projectId), ...managed.map((p) => p.id)])];
}

export function projectScope(ids: string[] | "ALL") {
  return ids === "ALL" ? {} : { projectId: { in: ids } };
}

import { AccountStatus, Role } from "@prisma/client";
import { prisma } from "./prisma";
import { badRequest, forbidden, notFound } from "./errors";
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

export function canManageProject(user: AuthUser, managerId: string) {
  return isAdmin(user) || (user.role === Role.PROJECT_MANAGER && managerId === user.id);
}

export async function assertActiveProjectManager(managerId: string) {
  const manager = await prisma.user.findUnique({
    where: { id: managerId },
    select: { id: true, name: true, role: true, status: true },
  });
  if (!manager) throw badRequest("Project manager not found");
  if (manager.role !== Role.PROJECT_MANAGER || manager.status !== AccountStatus.ACTIVE) {
    throw badRequest("Projects can only be assigned to an active project manager");
  }
  return manager;
}

export async function assertAllocatableMembers(userIds: string[]) {
  const uniqueIds = [...new Set(userIds)];
  if (!uniqueIds.length) return [];
  const users = await prisma.user.findMany({
    where: { id: { in: uniqueIds } },
    select: { id: true, name: true, role: true, status: true },
  });
  if (users.length !== uniqueIds.length) throw badRequest("One or more team members were not found");
  for (const user of users) {
    if (user.status !== AccountStatus.ACTIVE || user.role !== Role.TEAM_MEMBER) {
      throw badRequest("Only active team members can be allocated to a project");
    }
  }
  return users;
}

export async function assertAssignableUsers(actor: AuthUser, userIds: string[]) {
  const uniqueIds = [...new Set(userIds)];
  if (!uniqueIds.length) return [];
  const users = await prisma.user.findMany({
    where: { id: { in: uniqueIds } },
    select: { id: true, name: true, role: true, status: true },
  });
  if (users.length !== uniqueIds.length) throw badRequest("One or more assignees were not found");
  for (const user of users) {
    if (user.status !== AccountStatus.ACTIVE) throw badRequest(`${user.name} is not an active user`);
    if (actor.role === Role.ADMIN) {
      if (user.role !== Role.PROJECT_MANAGER && user.role !== Role.TEAM_MEMBER) {
        throw badRequest("Administrators can assign tasks to active project managers or team members");
      }
    } else if (actor.role === Role.PROJECT_MANAGER) {
      if (user.role !== Role.TEAM_MEMBER) {
        throw badRequest("Project managers can assign tasks only to active team members");
      }
    } else {
      throw forbidden("Team members cannot assign tasks");
    }
  }
  return users;
}

export async function ensureProjectAssignees(projectId: string, userIds: string[], addMissingMembers: boolean) {
  const uniqueIds = [...new Set(userIds)];
  const members = await prisma.projectMember.findMany({
    where: { projectId },
    select: { userId: true },
  });
  const memberIds = new Set(members.map((member) => member.userId));
  const missing = uniqueIds.filter((userId) => !memberIds.has(userId));
  if (!missing.length) return [];
  if (!addMissingMembers) {
    const users = await prisma.user.findMany({
      where: { id: { in: missing } },
      select: { id: true, name: true },
    });
    throw badRequest("Assignees must be allocated to the project", {
      missingUserIds: missing,
      missingNames: users.map((user) => user.name),
    });
  }
  await prisma.projectMember.createMany({
    data: missing.map((userId) => ({ projectId, userId })),
    skipDuplicates: true,
  });
  return missing;
}

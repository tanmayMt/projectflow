import { prisma } from "./prisma";

function isBoundary(value: string | undefined) {
  return !value || !/[A-Za-z0-9._%+-]/.test(value);
}

export async function resolveProjectMentions(content: string, projectId: string) {
  if (!content.includes("@")) return [] as string[];

  const [members, project] = await Promise.all([
    prisma.projectMember.findMany({
      where: { projectId },
      include: { user: { select: { id: true, name: true, email: true } } },
    }),
    prisma.project.findUnique({
      where: { id: projectId },
      select: { manager: { select: { id: true, name: true, email: true } } },
    }),
  ]);

  const candidates = members.map((member) => member.user);
  if (project?.manager && !candidates.some((user) => user.id === project.manager.id)) {
    candidates.push(project.manager);
  }

  const ranked = [...candidates].sort(
    (a, b) => Math.max(b.name.length, b.email.length) - Math.max(a.name.length, a.email.length),
  );
  const ids = new Set<string>();
  const lower = content.toLowerCase();
  let index = lower.indexOf("@");
  while (index !== -1) {
    const rest = content.slice(index + 1);
    const restLower = rest.toLowerCase();
    const found = ranked.find((user) => {
      if (restLower.startsWith(user.email.toLowerCase()) && isBoundary(rest[user.email.length])) return true;
      if (restLower.startsWith(user.name.toLowerCase()) && isBoundary(rest[user.name.length])) return true;
      return false;
    });
    if (found) ids.add(found.id);
    index = lower.indexOf("@", index + 1);
  }
  return [...ids];
}

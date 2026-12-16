import { prisma } from "./prisma";

export async function nextSequence(name: string): Promise<number> {
  const row = await prisma.sequence.upsert({
    where: { name },
    update: { value: { increment: 1 } },
    create: { name, value: 1 },
  });
  return row.value;
}

export async function nextProjectCode() {
  const n = await nextSequence("project");
  return `PF-${String(n).padStart(4, "0")}`;
}

export async function nextTaskCode() {
  const n = await nextSequence("task");
  return `TSK-${String(n).padStart(4, "0")}`;
}

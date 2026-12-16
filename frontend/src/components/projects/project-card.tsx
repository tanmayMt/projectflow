import { memo } from "react";
import { MoreHorizontal } from "lucide-react";
import { Link, useRouter } from "@/lib/router";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { PriorityBadge } from "@/components/ui/priority-badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { AvatarGroup } from "@/components/ui/avatar-group";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

export type ProjectCardData = {
  id: string;
  projectCode: string;
  name: string;
  description: string;
  status: string;
  priority: string;
  progress: number;
  startDate?: string;
  endDate: string;
  completedTasks?: number;
  manager: { name: string };
  members: { user: { name: string } }[];
  _count?: { tasks: number };
};

export const ProjectCard = memo(function ProjectCard({ project }: { project: ProjectCardData }) {
  const router = useRouter();
  const total = project._count?.tasks ?? 0;
  const completed = project.completedTasks ?? Math.round((project.progress / 100) * total);

  return (
    <Card className="wash-sky flex h-full flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[12px] text-muted">{project.projectCode}</p>
          <Link href={`/projects/${project.id}`} className="mt-0.5 block truncate text-sm font-semibold hover:text-primary">
            {project.name}
          </Link>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon" aria-label="Project actions">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => router.push(`/projects/${project.id}`)}>Open overview</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push(`/projects/${project.id}?tab=board`)}>Open board</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push(`/projects/${project.id}?tab=documents`)}>Open documents</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <p className="mt-2 line-clamp-2 text-[13px] text-muted">{project.description}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <StatusBadge status={project.status} />
        <PriorityBadge priority={project.priority} />
      </div>
      <div className="mt-3 flex items-center justify-between text-[12px] text-muted">
        <span>{project.manager.name}</span>
        <AvatarGroup names={project.members.map((member) => member.user.name)} />
      </div>
      <div className="mt-3">
        <div className="mb-1 flex justify-between text-[12px] text-muted">
          <span>
            {completed}/{total} tasks
          </span>
          <span>{project.progress}%</span>
        </div>
        <ProgressBar value={project.progress} />
      </div>
      <p className="mt-3 text-[12px] text-muted">
        {formatDate(project.startDate)} – {formatDate(project.endDate)}
      </p>
    </Card>
  );
});

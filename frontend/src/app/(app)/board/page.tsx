import { useEffect, useState } from "react";
import { toast } from "sonner";
import { NativeSelect } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar } from "@/components/ui/filter-bar";
import { Button } from "@/components/ui/button";
import { TaskBoard } from "@/components/tasks/task-board";
import { TaskDrawer } from "@/components/tasks/task-drawer";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { usePageActions } from "@/lib/page-actions";
import { useApi } from "@/hooks/use-api";

export default function BoardPage() {
  const { request, role } = useApi();
  const [tasks, setTasks] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [projectId, setProjectId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [priority, setPriority] = useState("");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const canCreate = role === "ADMIN" || role === "PROJECT_MANAGER";

  async function load() {
    const params = new URLSearchParams({ pageSize: "100" });
    if (projectId) params.set("projectId", projectId);
    if (assigneeId) params.set("assigneeId", assigneeId);
    if (priority) params.set("priority", priority);
    setTasks(await request(`/api/tasks?${params.toString()}`));
  }

  useEffect(() => {
    request("/api/projects?pageSize=50").then(setProjects).catch(() => undefined);
    request("/api/users?pageSize=50").then(setMembers).catch(() => undefined);
  }, [request]);

  useEffect(() => {
    load().catch((error) => toast.error(error.message));
  }, [projectId, assigneeId, priority, request]);

  usePageActions(
    canCreate ? (
      <Button size="sm" onClick={() => setCreateOpen(true)}>
        New task
      </Button>
    ) : null,
    [canCreate],
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Task Board"
        actions={
          canCreate ? (
            <Button onClick={() => setCreateOpen(true)}>New task</Button>
          ) : null
        }
      />
      <FilterBar>
        <NativeSelect className="w-48" value={projectId} onChange={(event) => setProjectId(event.target.value)}>
          <option value="">All projects</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect className="w-44" value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}>
          <option value="">All assignees</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect className="w-36" value={priority} onChange={(event) => setPriority(event.target.value)}>
          <option value="">All priorities</option>
          {["LOW", "MEDIUM", "HIGH", "URGENT"].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </NativeSelect>
      </FilterBar>
      <TaskBoard
        tasks={tasks}
        setTasks={setTasks}
        projects={projects}
        canCreate={canCreate}
        defaultProjectId={projectId || projects[0]?.id}
        onOpen={setTaskId}
        onReload={load}
      />
      <TaskDrawer taskId={taskId} onClose={() => setTaskId(null)} onChanged={load} />
      <CreateTaskDialog open={createOpen} onOpenChange={setCreateOpen} projects={projects} defaultProjectId={projectId || projects[0]?.id} onCreated={load} />
    </div>
  );
}

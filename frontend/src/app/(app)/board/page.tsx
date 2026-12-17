import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { NativeSelect } from "@/components/ui/select";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar } from "@/components/ui/filter-bar";
import { Button } from "@/components/ui/button";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { TaskBoard } from "@/components/tasks/task-board";
import { LazyTaskDrawer } from "@/components/tasks/lazy-task-drawer";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { usePageActions } from "@/lib/page-actions";
import { useApi } from "@/hooks/use-api";
import { useApiQuery } from "@/hooks/use-api-query";
import { invalidateTaskViews } from "@/lib/query-client";

export default function BoardPage() {
  const { role, user } = useApi();
  const queryClient = useQueryClient();
  const [projectId, setProjectId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [priority, setPriority] = useState("");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const params = new URLSearchParams({ pageSize: "300", view: "board" });
  if (projectId) params.set("projectId", projectId);
  if (assigneeId) params.set("assigneeId", assigneeId);
  if (priority) params.set("priority", priority);
  const taskKey = ["tasks", "board", projectId, assigneeId, priority] as const;

  const tasksQuery = useApiQuery<any[]>(taskKey, `/api/tasks?${params.toString()}`);
  const projectsQuery = useApiQuery<any[]>(["projects", "options"], "/api/projects?pageSize=50", { staleTime: 60_000 });
  const membersQuery = useApiQuery<any[]>(["users", "options"], "/api/users?pageSize=50", { staleTime: 60_000 });
  const tasks = tasksQuery.data ?? [];
  const projects = projectsQuery.data ?? [];
  const manageableProjects = role === "ADMIN" ? projects : projects.filter((project) => project.managerId === user?.id);
  const canCreate = manageableProjects.length > 0;
  const members = membersQuery.data ?? [];

  function setTasks(updater: React.SetStateAction<any[]>) {
    queryClient.setQueryData(taskKey, (current: any[] | undefined) => {
      const list = current ?? [];
      return typeof updater === "function" ? updater(list) : updater;
    });
  }

  async function reload() {
    await invalidateTaskViews(queryClient);
  }

  usePageActions(
    canCreate ? (
      <Button size="sm" onClick={() => setCreateOpen(true)}>
        New task
      </Button>
    ) : null,
    [canCreate],
  );

  if (tasksQuery.isLoading && !tasksQuery.data) return <PageSkeleton />;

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
        <SearchableSelect
          className="w-full sm:w-56"
          value={projectId}
          onChange={setProjectId}
          placeholder="All projects"
          options={projects.map((project) => ({ value: project.id, label: project.name }))}
        />
        <SearchableSelect
          className="w-full sm:w-52"
          value={assigneeId}
          onChange={setAssigneeId}
          placeholder="All assignees"
          options={members.map((member) => ({ value: member.id, label: member.name }))}
        />
        <NativeSelect className="w-full sm:w-36" value={priority} onChange={(event) => setPriority(event.target.value)}>
          <option value="">All priorities</option>
          {["LOW", "MEDIUM", "HIGH", "URGENT"].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </NativeSelect>
      </FilterBar>
      {tasksQuery.isError ? <p className="text-sm text-danger">The board could not be refreshed.</p> : null}
      <TaskBoard
        tasks={tasks}
        setTasks={setTasks}
        projects={manageableProjects}
        canCreate={canCreate}
        defaultProjectId={projectId && manageableProjects.some((project) => project.id === projectId) ? projectId : manageableProjects[0]?.id}
        onOpen={setTaskId}
        onReload={reload}
      />
      <LazyTaskDrawer taskId={taskId} onClose={() => setTaskId(null)} onChanged={reload} />
      <CreateTaskDialog open={createOpen} onOpenChange={setCreateOpen} projects={manageableProjects} defaultProjectId={projectId && manageableProjects.some((project) => project.id === projectId) ? projectId : manageableProjects[0]?.id} onCreated={reload} />
    </div>
  );
}

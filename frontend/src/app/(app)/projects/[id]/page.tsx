import { useParams, useRouter, useSearchParams } from "@/lib/router";
import { FormEvent, Suspense, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/select";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { AssigneeSelect } from "@/components/ui/assignee-select";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { PriorityBadge } from "@/components/ui/priority-badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { DataTable } from "@/components/ui/data-table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PromptDialog } from "@/components/ui/prompt-dialog";
import { Avatar, AvatarGroup } from "@/components/ui/avatar-group";
import { FilterBar } from "@/components/ui/filter-bar";
import { SearchInput } from "@/components/ui/search-input";
import { TaskBoard } from "@/components/tasks/task-board";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { useApi } from "@/hooks/use-api";
import { useApiQuery } from "@/hooks/use-api-query";
import { invalidateTaskViews, queryClient } from "@/lib/query-client";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { LazyTaskDrawer } from "@/components/tasks/lazy-task-drawer";
import { API_URL } from "@/lib/api";
import { formatDate, formatDateTime, statusLabel } from "@/lib/utils";
import { cn } from "@/lib/utils";

const tabs = [
  { id: "overview", label: "Overview" },
  { id: "list", label: "List" },
  { id: "board", label: "Board" },
  { id: "timeline", label: "Timeline" },
  { id: "team", label: "Team" },
  { id: "documents", label: "Documents" },
  { id: "discussions", label: "Discussions" },
  { id: "activity", label: "Activity" },
] as const;

function resolveTab(value: string | null) {
  if (value === "tasks") return "list";
  return (tabs.find((tab) => tab.id === value)?.id ?? "overview") as (typeof tabs)[number]["id"];
}

function ProjectDetailPageInner() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const { request, role, user } = useApi();
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [tab, setTab] = useState(resolveTab(search.get("tab")));
  const [taskId, setTaskId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [feedbackTarget, setFeedbackTarget] = useState<string | null>(null);
  const [progressForm, setProgressForm] = useState({ progress: 0, completedWork: "", remainingWork: "", blockers: "", nextSteps: "", taskId: "" });
  const [taskQuery, setTaskQuery] = useState("");

  const needsTasks = tab === "overview" || tab === "list" || tab === "board";
  const taskKey = ["tasks", "project", id] as const;
  const projectQuery = useApiQuery<any>(["project", id], id ? `/api/projects/${id}` : null);
  const tasksQuery = useApiQuery<any[]>(taskKey, id && needsTasks ? `/api/tasks?projectId=${id}&pageSize=300&view=board` : null);
  const activityQuery = useApiQuery<any[]>(["activity", id], id && tab === "activity" ? `/api/activity?projectId=${id}&pageSize=30` : null);
  const discussionsQuery = useApiQuery<any>(["discussions", id], id && tab === "discussions" ? `/api/discussions/project/${id}` : null);
  const documentsQuery = useApiQuery<any[]>(["documents", id], id && tab === "documents" ? `/api/documents?projectId=${id}` : null);
  const timelineQuery = useApiQuery<any>(["calendar", "timeline", id], id && tab === "timeline" ? `/api/calendar/timeline/${id}` : null);
  const progressQuery = useApiQuery<any[]>(["progress", id], id && tab === "overview" ? `/api/progress?projectId=${id}` : null);
  const usersQuery = useApiQuery<any[]>(["users", "team-options"], tab === "team" ? "/api/users?pageSize=100&status=ACTIVE&role=TEAM_MEMBER" : null, { staleTime: 60_000 });
  const managersQuery = useApiQuery<any[]>(["users", "managers"], role === "ADMIN" ? "/api/users?pageSize=100&status=ACTIVE&role=PROJECT_MANAGER" : null, { staleTime: 60_000 });

  const project = projectQuery.data;
  const tasks = tasksQuery.data ?? [];
  const visibleTasks = taskQuery.trim()
    ? tasks.filter((task) => `${task.taskCode} ${task.title}`.toLowerCase().includes(taskQuery.trim().toLowerCase()))
    : tasks;
  const activity = activityQuery.data ?? [];
  const discussions: any[] = discussionsQuery.data?.messages ?? [];
  const documents = documentsQuery.data ?? [];
  const timeline = timelineQuery.data;
  const progress = progressQuery.data ?? [];
  const users = usersQuery.data ?? [];

  function setTasks(updater: React.SetStateAction<any[]>) {
    queryClient.setQueryData(taskKey, (current: any[] | undefined) => {
      const list = current ?? [];
      return typeof updater === "function" ? updater(list) : updater;
    });
  }

  async function load() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["project", id] }),
      invalidateTaskViews(queryClient),
      queryClient.invalidateQueries({ queryKey: ["progress", id] }),
      queryClient.invalidateQueries({ queryKey: ["discussions", id] }),
      queryClient.invalidateQueries({ queryKey: ["documents"] }),
    ]);
  }

  if (projectQuery.isError) {
    return (
      <div className="rounded-lg border border-border bg-card p-5">
        <p className="text-sm font-medium">This project is not available.</p>
        <p className="mt-1 text-sm text-muted">{projectQuery.error instanceof Error ? projectQuery.error.message : "You do not have access to this project."}</p>
      </div>
    );
  }

  if (!project) return <PageSkeleton />;

  const canManage = role === "ADMIN" || (role === "PROJECT_MANAGER" && project.managerId === user?.id);
  const projectOption = [{ id: project.id, name: project.name, managerId: project.managerId, members: project.members }];
  const allocatedIds = new Set((project.members ?? []).map((member: any) => member.user.id));
  const allocatableMembers = users.filter((item) => item.role === "TEAM_MEMBER" && item.status === "ACTIVE" && !allocatedIds.has(item.id));
  const managers = (managersQuery.data ?? []).filter((item) => item.role === "PROJECT_MANAGER" && item.status === "ACTIVE");

  return (
    <div className="space-y-4">
      <PageHeader
        title={project.name}
        description={`${project.projectCode} · ${project.description}`}
        actions={
          <>
            {canManage ? (
              <Button
                variant="outline"
                onClick={async () => {
                  await request(`/api/projects/${id}/archive`, { method: "POST" });
                  toast.success("Project archived");
                  router.push("/projects");
                }}
              >
                Archive
              </Button>
            ) : null}
            {canManage ? (
              <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
                Delete
              </Button>
            ) : null}
          </>
        }
      />
      <div className="flex flex-wrap gap-3 text-[13px] text-muted">
        <StatusBadge status={project.status} />
        <PriorityBadge priority={project.priority} />
        {role === "ADMIN" ? (
          <div className="w-full max-w-xs sm:w-64">
            <SearchableSelect
              value={project.managerId}
              onChange={async (managerId) => {
                if (!managerId || managerId === project.managerId) return;
                try {
                  await request(`/api/projects/${id}`, { method: "PATCH", body: JSON.stringify({ managerId }) });
                  toast.success("Project manager updated");
                  await load();
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Could not update project manager");
                }
              }}
              placeholder="Select manager"
              options={managers.map((manager) => ({ value: manager.id, label: manager.name }))}
            />
          </div>
        ) : (
          <span className="inline-flex items-center gap-2">
            Manager: {project.manager.name}
          </span>
        )}
        <AvatarGroup names={(project.members ?? []).map((member: any) => member.user.name)} limit={4} />
        <span>
          {formatDate(project.startDate)} – {formatDate(project.endDate)}
        </span>
      </div>
      <div className="max-w-md">
        <ProgressBar value={project.progress} />
      </div>
      <div className="flex gap-1 overflow-x-auto border-b border-border">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cn("shrink-0 border-b-2 px-3 py-2 text-[13px] font-medium", tab === item.id ? "border-primary text-foreground" : "border-transparent text-muted")}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Project details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>Manager: {project.manager.name}</p>
              <p>Status: {statusLabel[project.status] ?? project.status}</p>
              <p>Priority: {project.priority}</p>
              <p>
                Dates: {formatDate(project.startDate)} – {formatDate(project.endDate)}
              </p>
              <p>Progress: {project.progress}%</p>
              <p>Created by: {project.createdBy.name}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Submit progress update</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                className="space-y-2"
                onSubmit={async (event) => {
                  event.preventDefault();
                  await request("/api/progress", { method: "POST", body: JSON.stringify({ ...progressForm, projectId: id, progress: Number(progressForm.progress) }) });
                  toast.success("Progress update submitted");
                  await load();
                }}
              >
                <NativeSelect value={progressForm.taskId} onChange={(event) => setProgressForm({ ...progressForm, taskId: event.target.value })}>
                  <option value="">Project-level update</option>
                  {tasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.taskCode} {task.title}
                    </option>
                  ))}
                </NativeSelect>
                <Input type="number" min={0} max={100} value={progressForm.progress} onChange={(event) => setProgressForm({ ...progressForm, progress: Number(event.target.value) })} />
                <Textarea placeholder="Completed work" value={progressForm.completedWork} onChange={(event) => setProgressForm({ ...progressForm, completedWork: event.target.value })} required />
                <Textarea placeholder="Remaining work" value={progressForm.remainingWork} onChange={(event) => setProgressForm({ ...progressForm, remainingWork: event.target.value })} required />
                <Input placeholder="Blockers" value={progressForm.blockers} onChange={(event) => setProgressForm({ ...progressForm, blockers: event.target.value })} />
                <Input placeholder="Next steps" value={progressForm.nextSteps} onChange={(event) => setProgressForm({ ...progressForm, nextSteps: event.target.value })} />
                <Button type="submit">Submit update</Button>
              </form>
            </CardContent>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Progress history</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {progress.map((item) => (
                <div key={item.id} className="rounded-lg border border-border p-3">
                  <p className="font-medium">
                    {item.author.name} · {item.progress}%
                  </p>
                  <p>{item.completedWork}</p>
                  {item.feedback ? <p className="text-primary">Feedback: {item.feedback}</p> : null}
                  {canManage ? (
                    <Button size="sm" variant="outline" className="mt-2" onClick={() => setFeedbackTarget(item.id)}>
                      Add feedback
                    </Button>
                  ) : null}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "list" && (
        <div className="space-y-3">
          <FilterBar>
            <SearchInput value={taskQuery} onChange={setTaskQuery} placeholder="Search tasks" />
            {canManage ? <Button onClick={() => setCreateOpen(true)}>Add task</Button> : null}
          </FilterBar>
          <DataTable
            rows={visibleTasks}
            emptyTitle="No tasks"
            emptyDescription="Create the first task for this project."
            onRowClick={(row) => setTaskId(row.id)}
            columns={[
              { key: "title", header: "Task", sortable: true, sortValue: (row) => row.title, render: (row) => `${row.taskCode} · ${row.title}` },
              { key: "status", header: "Status", sortable: true, render: (row) => <StatusBadge status={row.status} /> },
              { key: "priority", header: "Priority", sortable: true, render: (row) => <PriorityBadge priority={row.priority} /> },
              { key: "dueDate", header: "Due", sortable: true, sortValue: (row) => row.dueDate ?? "", render: (row) => formatDate(row.dueDate) },
              { key: "progress", header: "Progress", sortable: true, render: (row) => `${row.progress}%` },
            ]}
          />
        </div>
      )}

      {tab === "board" && (
        <div className="space-y-3">
        <FilterBar>
          <SearchInput value={taskQuery} onChange={setTaskQuery} placeholder="Search tasks" />
          {canManage ? <Button onClick={() => setCreateOpen(true)}>Add task</Button> : null}
        </FilterBar>
        <TaskBoard
          tasks={tasks}
          setTasks={setTasks}
          projects={projectOption}
          canCreate={canManage}
          defaultProjectId={project.id}
          query={taskQuery}
          onOpen={setTaskId}
          onReload={load}
        />
        </div>
      )}

      {tab === "timeline" && (
        <div className="space-y-3">
          {(timeline?.tasks ?? []).map((task: any) => (
            <button key={task.id} type="button" className="w-full rounded-lg border border-border p-3 text-left" onClick={() => setTaskId(task.id)}>
              <div className="flex justify-between text-sm">
                <span>
                  {task.taskCode} · {task.title}
                </span>
                <span>{task.progress}%</span>
              </div>
              <p className="text-[12px] text-muted">
                {formatDate(task.startDate)} → {formatDate(task.dueDate)} · {task.status}
              </p>
              <div className="mt-2">
                <ProgressBar value={task.progress} />
              </div>
            </button>
          ))}
        </div>
      )}

      {tab === "team" && (
        <div className="space-y-3">
          {canManage ? (
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={async (event: FormEvent<HTMLFormElement>) => {
                event.preventDefault();
                if (!memberIds.length) {
                  toast.error("Select at least one team member");
                  return;
                }
                try {
                  for (const userId of memberIds) {
                    await request(`/api/projects/${id}/members`, { method: "POST", body: JSON.stringify({ userId }) });
                  }
                  toast.success(memberIds.length === 1 ? "Member added" : "Members added");
                  setMemberIds([]);
                  await load();
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Could not add members");
                }
              }}
            >
              <div className="w-full sm:w-72">
                <AssigneeSelect
                  members={allocatableMembers.map((item) => ({ id: item.id, name: item.name, role: item.role }))}
                  value={memberIds}
                  onChange={setMemberIds}
                  searchPlaceholder="Search team members"
                  emptyLabel="No unallocated team members available."
                />
              </div>
              <Button type="submit">Add members</Button>
            </form>
          ) : null}
          {project.members.map((member: any) => (
            <div key={member.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
              <div className="flex items-center gap-2">
                <Avatar name={member.user.name} />
                <span>
                  {member.user.name} · {member.user.designation ?? "Member"}
                </span>
              </div>
              {canManage && member.user.id !== project.managerId ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await request(`/api/projects/${id}/members/${member.user.id}`, { method: "DELETE" });
                    toast.success("Member removed");
                    await load();
                  }}
                >
                  Remove
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {tab === "documents" && (
        <div className="space-y-3">
          <div className="space-y-1">
            <Label>Upload file</Label>
            <Input
              type="file"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const form = new FormData();
                form.append("file", file);
                form.append("projectId", id ?? "");
                form.append("name", file.name);
                await request("/api/documents", { method: "POST", body: form });
                toast.success("Document uploaded");
                await load();
              }}
            />
          </div>
          <DataTable
            rows={documents}
            emptyTitle="No documents"
            emptyDescription="Upload the first file for this project."
            columns={[
              { key: "name", header: "Name", sortable: true, render: (row) => row.name },
              { key: "createdAt", header: "Uploaded", render: (row) => formatDate(row.createdAt) },
              {
                key: "actions",
                header: "Actions",
                render: (row) => (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async (event) => {
                      event.stopPropagation();
                      const data = await request<{ url: string }>(`/api/documents/${row.id}/url`);
                      window.open(data.url.startsWith("http") ? data.url : `${API_URL}${data.url}`, "_blank");
                    }}
                  >
                    Download
                  </Button>
                ),
              },
            ]}
          />
        </div>
      )}

      {tab === "discussions" && (
        <div className="space-y-3">
          {discussions.map((item) => (
            <div key={item.id} className="rounded-lg border border-border p-3 text-sm">
              <div className="flex justify-between">
                <p className="font-medium">{item.author.name}</p>
                <p className="text-[12px] text-muted">{formatDateTime(item.createdAt)}</p>
              </div>
              <p className="mt-1">{item.content}</p>
            </div>
          ))}
          <div className="flex gap-2">
            <Input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Write a discussion message" />
            <Button
              onClick={async () => {
                await request("/api/discussions", { method: "POST", body: JSON.stringify({ projectId: id, content: message }) });
                setMessage("");
                await load();
              }}
            >
              Send
            </Button>
          </div>
        </div>
      )}

      {tab === "activity" && (
        <DataTable
          rows={activity}
          emptyTitle="No activity"
          emptyDescription="Project events will appear here."
          columns={[
            { key: "summary", header: "Event", render: (row) => row.summary },
            { key: "createdAt", header: "When", sortable: true, sortValue: (row) => row.createdAt, render: (row) => formatDateTime(row.createdAt) },
          ]}
        />
      )}

      <LazyTaskDrawer taskId={taskId} onClose={() => setTaskId(null)} onChanged={load} />
      <CreateTaskDialog open={createOpen} onOpenChange={setCreateOpen} projects={projectOption} defaultProjectId={project.id} onCreated={load} />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this project?"
        description="This permanently removes the project and its related records."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          await request(`/api/projects/${id}`, { method: "DELETE" });
          toast.success("Project deleted");
          router.push("/projects");
        }}
      />
      <PromptDialog
        open={Boolean(feedbackTarget)}
        onOpenChange={(open) => {
          if (!open) setFeedbackTarget(null);
        }}
        title="Add feedback"
        label="Feedback"
        multiline
        onSubmit={async (feedback) => {
          if (!feedbackTarget) return;
          await request(`/api/progress/${feedbackTarget}/feedback`, { method: "POST", body: JSON.stringify({ feedback }) });
          toast.success("Feedback saved");
          await load();
        }}
      />
    </div>
  );
}

export default function ProjectDetailPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading project...</p>}>
      <ProjectDetailPageInner />
    </Suspense>
  );
}

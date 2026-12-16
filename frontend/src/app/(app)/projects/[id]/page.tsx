import { useParams, useRouter, useSearchParams } from "@/lib/router";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { PriorityBadge } from "@/components/ui/priority-badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { DataTable } from "@/components/ui/data-table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PromptDialog } from "@/components/ui/prompt-dialog";
import { Avatar } from "@/components/ui/avatar-group";
import { TaskBoard } from "@/components/tasks/task-board";
import { TaskDrawer } from "@/components/tasks/task-drawer";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { useApi } from "@/hooks/use-api";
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
  const { request, role } = useApi();
  const [tab, setTab] = useState(resolveTab(search.get("tab")));
  const [project, setProject] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [activity, setActivity] = useState<any[]>([]);
  const [discussions, setDiscussions] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [timeline, setTimeline] = useState<any>(null);
  const [progress, setProgress] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [feedbackTarget, setFeedbackTarget] = useState<string | null>(null);
  const [progressForm, setProgressForm] = useState({ progress: 0, completedWork: "", remainingWork: "", blockers: "", nextSteps: "", taskId: "" });

  async function load() {
    const [p, t, a, d, docs, tl, pu, u] = await Promise.all([
      request<any>(`/api/projects/${id}`),
      request<any[]>(`/api/tasks?projectId=${id}&pageSize=100`),
      request<any[]>(`/api/activity?projectId=${id}&pageSize=30`),
      request<any>(`/api/discussions/project/${id}`),
      request<any[]>(`/api/documents?projectId=${id}`),
      request<any>(`/api/calendar/timeline/${id}`),
      request<any[]>(`/api/progress?projectId=${id}`),
      request<any[]>("/api/users?pageSize=50"),
    ]);
    setProject(p);
    setTasks(t);
    setActivity(a);
    setDiscussions(d.messages ?? []);
    setDocuments(docs);
    setTimeline(tl);
    setProgress(pu);
    setUsers(u);
  }

  useEffect(() => {
    load().catch((error) => toast.error(error.message));
  }, [id, request]);

  if (!project) return <p className="text-sm text-muted">Loading project...</p>;

  const canManage = role === "ADMIN" || role === "PROJECT_MANAGER";
  const projectOption = [{ id: project.id, name: project.name, members: project.members }];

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
        <span>Manager: {project.manager.name}</span>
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
          {canManage ? <Button onClick={() => setCreateOpen(true)}>Create task</Button> : null}
          <DataTable
            rows={tasks}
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
        <TaskBoard
          tasks={tasks}
          setTasks={setTasks}
          projects={projectOption}
          canCreate={canManage}
          defaultProjectId={project.id}
          onOpen={setTaskId}
          onReload={load}
        />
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
              className="flex flex-wrap gap-2"
              onSubmit={async (event: FormEvent<HTMLFormElement>) => {
                event.preventDefault();
                const userId = String(new FormData(event.currentTarget).get("userId"));
                await request(`/api/projects/${id}/members`, { method: "POST", body: JSON.stringify({ userId }) });
                toast.success("Member added");
                await load();
              }}
            >
              <NativeSelect name="userId" className="w-56">
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </NativeSelect>
              <Button type="submit">Add member</Button>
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

      <TaskDrawer taskId={taskId} onClose={() => setTaskId(null)} onChanged={load} />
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

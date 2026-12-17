import { FormEvent, useEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import { PriorityBadge } from "@/components/ui/priority-badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { AvatarGroup } from "@/components/ui/avatar-group";
import { AssigneeSelect } from "@/components/ui/assignee-select";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useApi } from "@/hooks/use-api";
import { useApiQuery } from "@/hooks/use-api-query";
import { API_URL } from "@/lib/api";
import { formatBytes, formatDate, formatDateTime } from "@/lib/utils";

type TaskDetail = {
  id: string;
  taskCode: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  progress: number;
  dueDate?: string | null;
  startDate?: string | null;
  estimatedHours: number;
  actualHours: number;
  overdue?: boolean;
  reviewFeedback?: string | null;
  project: { id: string; name: string; managerId: string };
  assignees: { user: { id: string; name: string } }[];
  subtasks: { id: string; title: string; completed: boolean }[];
  comments?: { id: string; content: string; createdAt?: string; author: { name: string }; attachment?: string | null; replies?: { id: string; content: string; author: { name: string } }[] }[];
  attachments?: { id: string; fileName: string; mimeType: string; size: number }[];
  activityLogs?: { id: string; summary: string; createdAt: string }[];
};

export function TaskDrawer({ taskId, onClose, onChanged }: { taskId: string | null; onClose: () => void; onChanged?: () => void }) {
  const { request, role, user } = useApi();
  const usersQuery = useApiQuery<{ id: string; name: string; role: string; status: string }[]>(
    ["users", "assignable"],
    taskId ? "/api/users?pageSize=100&status=ACTIVE" : null,
    { staleTime: 60_000 },
  );
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [comment, setComment] = useState("");
  const [feedback, setFeedback] = useState("");
  const [subtask, setSubtask] = useState("");
  const [allocatedIds, setAllocatedIds] = useState<string[]>([]);
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [updates, setUpdates] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function load() {
    if (!taskId) return;
    const data = await request<TaskDetail>(`/api/tasks/${taskId}`);
    setTask(data);
    setAssigneeIds(data.assignees.map((item) => item.user.id));
    const project = await request<any>(`/api/projects/${data.project.id}`);
    setAllocatedIds((project.members ?? []).map((member: any) => member.user.id));
    setUpdates(await request<any[]>(`/api/progress?taskId=${taskId}`));
  }

  useEffect(() => {
    setTask(null);
    load().catch((error) => toast.error(error.message));
  }, [taskId, request]);

  if (!taskId) return null;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!task) return;
    setSaving(true);
    try {
      await request(`/api/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: task.title,
          description: task.description,
          progress: Number(task.progress),
          actualHours: Number(task.actualHours),
          dueDate: task.dueDate,
          startDate: task.startDate,
          priority: task.priority,
        }),
      });
      toast.success("Task updated");
      onChanged?.();
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update failed");
    } finally {
      setSaving(false);
    }
  }

  const canReview = role === "ADMIN" || (role === "PROJECT_MANAGER" && task?.project.managerId === user?.id);
  const allocated = new Set(allocatedIds);
  const members = (usersQuery.data ?? [])
    .filter((person) => person.status === "ACTIVE" && (role === "ADMIN" ? person.role === "PROJECT_MANAGER" || person.role === "TEAM_MEMBER" : person.role === "TEAM_MEMBER"))
    .map((person) => ({ id: person.id, name: person.name, role: person.role, allocated: allocated.has(person.id) }));
  const missingAssignees = members.filter((member) => assigneeIds.includes(member.id) && !member.allocated);

  async function saveAssignees(addMissingMembers: boolean) {
    if (!task) return;
    if (!assigneeIds.length) {
      toast.error("Select at least one assignee");
      return;
    }
    setAssigning(true);
    try {
      await request(`/api/tasks/${task.id}/assign`, { method: "POST", body: JSON.stringify({ assigneeIds, addMissingMembers }) });
      toast.success("Assignees updated");
      setConfirmOpen(false);
      onChanged?.();
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update assignees");
    } finally {
      setAssigning(false);
    }
  }

  async function openAttachment(attachmentId: string) {
    if (!task) return;
    const data = await request<{ url: string }>(`/api/tasks/${task.id}/attachments/${attachmentId}/url`);
    window.open(data.url.startsWith("http") ? data.url : `${API_URL}${data.url}`, "_blank");
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30">
      <button className="flex-1" onClick={onClose} aria-label="Close task details" />
      <aside className="flex h-full w-full flex-col overflow-hidden border-l border-border bg-card md:w-[520px] md:max-w-[560px]">
        {!task ? (
          <p className="p-5 text-sm text-muted">Loading task...</p>
        ) : (
          <form className="flex h-full flex-col" onSubmit={save}>
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div className="min-w-0">
                <p className="text-[12px] text-muted">{task.taskCode}</p>
                <Input className="mt-1" value={task.title} onChange={(event) => setTask({ ...task, title: event.target.value })} />
              </div>
              <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Close">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              <div className="flex flex-wrap gap-2">
                <StatusBadge status={task.status} />
                <PriorityBadge priority={task.priority} />
                {task.overdue ? <span className="text-[12px] font-medium text-danger">Overdue</span> : null}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Status</Label>
                  <NativeSelect
                    value={task.status}
                    onChange={async (event) => {
                      try {
                        await request(`/api/tasks/${task.id}/status`, { method: "POST", body: JSON.stringify({ status: event.target.value }) });
                        toast.success("Status updated");
                        onChanged?.();
                        await load();
                      } catch (error) {
                        toast.error(error instanceof Error ? error.message : "Status change failed");
                      }
                    }}
                  >
                    <option value="TODO">To Do</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="UNDER_REVIEW">Under Review</option>
                    <option value="COMPLETED">Completed</option>
                  </NativeSelect>
                </div>
                <div className="space-y-1">
                  <Label>Priority</Label>
                  <NativeSelect value={task.priority} onChange={(event) => setTask({ ...task, priority: event.target.value })}>
                    {["LOW", "MEDIUM", "HIGH", "URGENT"].map((priority) => (
                      <option key={priority}>{priority}</option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1">
                  <Label>Start date</Label>
                  <DatePicker value={task.startDate ? task.startDate.slice(0, 10) : ""} onChange={(event) => setTask({ ...task, startDate: event.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label>Deadline</Label>
                  <DatePicker value={task.dueDate ? task.dueDate.slice(0, 10) : ""} onChange={(event) => setTask({ ...task, dueDate: event.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label>Progress</Label>
                  <Input type="number" min={0} max={100} value={task.progress} onChange={(event) => setTask({ ...task, progress: Number(event.target.value) })} />
                </div>
                <div className="space-y-1">
                  <Label>Actual hours</Label>
                  <Input type="number" value={task.actualHours} onChange={(event) => setTask({ ...task, actualHours: Number(event.target.value) })} />
                </div>
              </div>
              <ProgressBar value={task.progress} />
              <div className="space-y-1">
                <Label>Description</Label>
                <Textarea value={task.description} onChange={(event) => setTask({ ...task, description: event.target.value })} />
              </div>
              <section>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Assigned members</h3>
                  <AvatarGroup names={task.assignees.map((item) => item.user.name)} />
                </div>
                {canReview ? (
                  <>
                    <AssigneeSelect members={members} value={assigneeIds} onChange={setAssigneeIds} />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      loading={assigning}
                      onClick={() => {
                        if (!assigneeIds.length) {
                          toast.error("Select at least one assignee");
                          return;
                        }
                        if (missingAssignees.length) {
                          setConfirmOpen(true);
                          return;
                        }
                        void saveAssignees(false);
                      }}
                    >
                      Save assignees
                    </Button>
                    <ConfirmDialog
                      open={confirmOpen}
                      onOpenChange={setConfirmOpen}
                      title="Add assignees to this project?"
                      description={`${missingAssignees.map((member) => member.name).join(", ")} ${missingAssignees.length === 1 ? "is" : "are"} not allocated to this project. Add ${missingAssignees.length === 1 ? "this person" : "these people"} and assign the task?`}
                      confirmLabel="Add and assign"
                      loading={assigning}
                      onConfirm={() => saveAssignees(true)}
                    />
                  </>
                ) : (
                  <p className="text-sm text-muted">{task.assignees.map((item) => item.user.name).join(", ") || "Unassigned"}</p>
                )}
              </section>
              <section>
                <h3 className="mb-2 text-sm font-semibold">Subtasks and checklist</h3>
                <div className="space-y-2">
                  {task.subtasks.map((item) => (
                    <label key={item.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        onChange={async (event) => {
                          await request(`/api/tasks/${task.id}/subtasks/${item.id}`, { method: "PATCH", body: JSON.stringify({ completed: event.target.checked }) });
                          await load();
                          onChanged?.();
                        }}
                      />
                      {item.title}
                    </label>
                  ))}
                </div>
                <div className="mt-2 flex gap-2">
                  <Input value={subtask} onChange={(event) => setSubtask(event.target.value)} placeholder="Add checklist item" />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={async () => {
                      if (!subtask.trim()) return;
                      await request(`/api/tasks/${task.id}/subtasks`, { method: "POST", body: JSON.stringify({ title: subtask }) });
                      setSubtask("");
                      await load();
                    }}
                  >
                    Add
                  </Button>
                </div>
              </section>
              <section>
                <h3 className="mb-2 text-sm font-semibold">Progress updates</h3>
                <div className="space-y-2">
                  {updates.map((item) => (
                    <div key={item.id} className="rounded-lg border border-border p-3 text-sm">
                      <p className="font-medium">
                        {item.author.name} · {item.progress}%
                      </p>
                      <p className="text-muted">{item.completedWork}</p>
                    </div>
                  ))}
                  {!updates.length ? <p className="text-sm text-muted">No progress updates yet.</p> : null}
                </div>
              </section>
              <section>
                <h3 className="mb-2 text-sm font-semibold">Attachments</h3>
                <div className="space-y-2">
                  {(task.attachments ?? []).map((file) => (
                    <div key={file.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                      <span>
                        {file.fileName} · {formatBytes(file.size)}
                      </span>
                      <Button type="button" size="sm" variant="outline" onClick={() => openAttachment(file.id)}>
                        Download
                      </Button>
                    </div>
                  ))}
                </div>
                <Input
                  className="mt-2"
                  type="file"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    const form = new FormData();
                    form.append("file", file);
                    await request(`/api/tasks/${task.id}/attachments`, { method: "POST", body: form });
                    toast.success("Attachment uploaded");
                    await load();
                  }}
                />
              </section>
              <section>
                <h3 className="mb-2 text-sm font-semibold">Comments</h3>
                <div className="space-y-2">
                  {(task.comments ?? []).map((item) => (
                    <div key={item.id} className="rounded-lg bg-secondary p-3 text-sm">
                      <p className="font-medium">{item.author.name}</p>
                      <p>{item.content}</p>
                      {(item.replies ?? []).map((reply) => (
                        <p key={reply.id} className="mt-1 pl-3 text-muted">
                          {reply.author.name}: {reply.content}
                        </p>
                      ))}
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex gap-2">
                  <Input value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Write a comment. Mention with @email or @name" />
                  <Button
                    type="button"
                    onClick={async () => {
                      if (!comment.trim()) return;
                      await request("/api/comments", { method: "POST", body: JSON.stringify({ taskId: task.id, content: comment }) });
                      setComment("");
                      await load();
                    }}
                  >
                    Send
                  </Button>
                </div>
              </section>
              <section>
                <h3 className="mb-2 text-sm font-semibold">Activity history</h3>
                <div className="space-y-1 text-sm text-muted">
                  {(task.activityLogs ?? []).map((item) => (
                    <p key={item.id}>
                      {item.summary} · {formatDateTime(item.createdAt) || formatDate(item.createdAt)}
                    </p>
                  ))}
                </div>
              </section>
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">Review and approval</h3>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={async () => {
                    try {
                      await request(`/api/tasks/${task.id}/submit-review`, { method: "POST" });
                      toast.success("Submitted for review");
                      onChanged?.();
                      await load();
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : "Submit failed");
                    }
                  }}
                >
                  Submit for review
                </Button>
                {canReview && task.status === "UNDER_REVIEW" ? (
                  <div className="space-y-2">
                    <Textarea value={feedback} onChange={(event) => setFeedback(event.target.value)} placeholder="Review feedback" />
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        onClick={async () => {
                          await request(`/api/tasks/${task.id}/review`, { method: "POST", body: JSON.stringify({ decision: "APPROVE" }) });
                          toast.success("Task approved");
                          onChanged?.();
                          await load();
                        }}
                      >
                        Approve
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={async () => {
                          if (!feedback.trim()) {
                            toast.error("Add feedback before requesting changes");
                            return;
                          }
                          await request(`/api/tasks/${task.id}/review`, { method: "POST", body: JSON.stringify({ decision: "REJECT", feedback }) });
                          toast.success("Changes requested");
                          onChanged?.();
                          await load();
                        }}
                      >
                        Request changes
                      </Button>
                    </div>
                  </div>
                ) : null}
                {task.reviewFeedback ? <p className="text-sm text-muted">Review feedback: {task.reviewFeedback}</p> : null}
              </section>
            </div>
            <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                {saving ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}

export { TaskDrawer as TaskDetailsDrawer };

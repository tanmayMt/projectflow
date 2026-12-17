import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { AssigneeSelect } from "@/components/ui/assignee-select";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useApi } from "@/hooks/use-api";
import { useApiQuery } from "@/hooks/use-api-query";

type ProjectOption = {
  id: string;
  name: string;
  managerId?: string;
  members?: { user: { id: string; name: string } }[];
};

type UserOption = { id: string; name: string; role: string; status: string };

export function CreateTaskDialog({
  open,
  onOpenChange,
  projects,
  defaultProjectId,
  defaultStatus,
  defaultDueDate,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: ProjectOption[];
  defaultProjectId?: string;
  defaultStatus?: string;
  defaultDueDate?: string;
  onCreated: () => void | Promise<void>;
}) {
  const { request, role } = useApi();
  const usersQuery = useApiQuery<UserOption[]>(["users", "assignable"], open ? "/api/users?pageSize=100&status=ACTIVE" : null, { staleTime: 60_000 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    projectId: defaultProjectId ?? "",
    startDate: "",
    dueDate: "",
    priority: "MEDIUM",
    assigneeIds: [] as string[],
  });

  useEffect(() => {
    if (!open) return;
    setError("");
    setForm((prev) => ({
      ...prev,
      projectId: defaultProjectId || prev.projectId || projects[0]?.id || "",
      title: "",
      description: "",
      assigneeIds: [],
      startDate: defaultDueDate ?? "",
      dueDate: defaultDueDate ?? "",
    }));
  }, [open, defaultProjectId, defaultDueDate, projects]);

  const selected = projects.find((project) => project.id === form.projectId);
  const allocatedIds = new Set((selected?.members ?? []).map((member) => member.user.id));
  const members = (usersQuery.data ?? [])
    .filter((user) => user.status === "ACTIVE" && (role === "ADMIN" ? user.role === "PROJECT_MANAGER" || user.role === "TEAM_MEMBER" : user.role === "TEAM_MEMBER"))
    .map((user) => ({ id: user.id, name: user.name, role: user.role, allocated: allocatedIds.has(user.id) }));
  const missingAssignees = members.filter((member) => form.assigneeIds.includes(member.id) && !member.allocated);

  async function createTask(addMissingMembers: boolean) {
    setLoading(true);
    setError("");
    try {
      await request("/api/tasks", {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          projectId: form.projectId,
          assigneeIds: form.assigneeIds,
          addMissingMembers,
          startDate: form.startDate || null,
          dueDate: form.dueDate || null,
          priority: form.priority,
          status: defaultStatus,
        }),
      });
      toast.success("Task created");
      setConfirmOpen(false);
      onOpenChange(false);
      await onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create task");
    } finally {
      setLoading(false);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!form.title.trim() || !form.description.trim() || !form.projectId) {
      setError("Title, description and project are required.");
      return;
    }
    if (missingAssignees.length) {
      setConfirmOpen(true);
      return;
    }
    await createTask(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create task</DialogTitle>
        </DialogHeader>
        <form className="space-y-3" onSubmit={onSubmit}>
          <div className="space-y-1">
            <Label required>Title</Label>
            <Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required />
          </div>
          <div className="space-y-1">
            <Label required>Description</Label>
            <Textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required />
          </div>
          <div className="space-y-1">
            <Label required>Project</Label>
            <SearchableSelect
              value={form.projectId}
              onChange={(projectId) => setForm({ ...form, projectId, assigneeIds: [] })}
              placeholder="Select project"
              options={projects.map((project) => ({ value: project.id, label: project.name }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label>Start date</Label>
              <DatePicker value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Deadline</Label>
              <DatePicker value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Priority</Label>
            <NativeSelect value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}>
              {["LOW", "MEDIUM", "HIGH", "URGENT"].map((priority) => (
                <option key={priority}>{priority}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label>Assignees</Label>
            <AssigneeSelect members={members} value={form.assigneeIds} onChange={(assigneeIds) => setForm({ ...form, assigneeIds })} />
          </div>
          {error ? <p className="text-[13px] text-danger">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={loading}>
              {loading ? "Creating..." : "Create task"}
            </Button>
          </div>
        </form>
      </DialogContent>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Add assignees to this project?"
        description={`${missingAssignees.map((member) => member.name).join(", ")} ${missingAssignees.length === 1 ? "is" : "are"} not allocated to this project. Add ${missingAssignees.length === 1 ? "this person" : "these people"} and assign the task?`}
        confirmLabel="Add and assign"
        loading={loading}
        onConfirm={() => createTask(true)}
      />
    </Dialog>
  );
}

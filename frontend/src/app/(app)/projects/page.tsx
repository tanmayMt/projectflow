import { FormEvent, useState } from "react";
import { LayoutGrid, List } from "lucide-react";
import { toast } from "sonner";
import { Link } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { AssigneeSelect } from "@/components/ui/assignee-select";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar } from "@/components/ui/filter-bar";
import { SearchInput } from "@/components/ui/search-input";
import { DataTable } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/status-badge";
import { PriorityBadge } from "@/components/ui/priority-badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { AvatarGroup } from "@/components/ui/avatar-group";
import { ProjectCard, type ProjectCardData } from "@/components/projects/project-card";
import { usePageActions } from "@/lib/page-actions";
import { useApi } from "@/hooks/use-api";
import { useApiQuery } from "@/hooks/use-api-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { queryClient } from "@/lib/query-client";
import { formatDate, statusLabel } from "@/lib/utils";

type Project = ProjectCardData & { startDate: string };

export default function ProjectsPage() {
  const { request, role, user } = useApi();
  const [view, setView] = useState<"grid" | "table">("grid");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [sort, setSort] = useState("updatedAt");
  const debouncedQ = useDebouncedValue(q);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [form, setForm] = useState({
    name: "",
    description: "",
    managerId: "",
    memberIds: [] as string[],
    startDate: "",
    endDate: "",
    priority: "MEDIUM",
    status: "PLANNING",
  });

  const params = new URLSearchParams({ pageSize: "100", q: debouncedQ, sort, order: sort === "name" ? "asc" : "desc" });
  if (status) params.set("status", status);
  if (priority) params.set("priority", priority);
  const projectsQuery = useApiQuery<Project[]>(["projects", "list", debouncedQ, status, priority, sort], `/api/projects?${params.toString()}`);
  const usersQuery = useApiQuery<{ id: string; name: string; role: string; status: string }[]>(["users", "managers"], user?.id ? "/api/users?pageSize=100&status=ACTIVE&role=PROJECT_MANAGER" : null, { staleTime: 60_000 });
  const membersQuery = useApiQuery<{ id: string; name: string; role: string; status: string }[]>(["users", "allocatable"], user?.id ? "/api/users?pageSize=100&status=ACTIVE&role=TEAM_MEMBER" : null, { staleTime: 60_000 });
  const items = projectsQuery.data ?? [];
  const loading = projectsQuery.isLoading && !projectsQuery.data;
  const managers = (usersQuery.data ?? []).filter((item) => item.role === "PROJECT_MANAGER" && item.status === "ACTIVE" && (role === "ADMIN" || item.id === user?.id));
  const teamMembers = (membersQuery.data ?? []).filter((item) => item.role === "TEAM_MEMBER" && item.status === "ACTIVE");

  async function load() {
    await queryClient.invalidateQueries({ queryKey: ["projects"] });
  }

  const canCreate = role === "ADMIN" || role === "PROJECT_MANAGER";

  usePageActions(
    canCreate ? (
      <Button size="sm" onClick={() => setOpen(true)}>
        New project
      </Button>
    ) : null,
    [canCreate],
  );

  async function createProject(event: FormEvent) {
    event.preventDefault();
    const managerId = form.managerId || (role === "PROJECT_MANAGER" ? user?.id : "") || "";
    if (!form.name.trim() || !form.description.trim() || !managerId || !form.startDate || !form.endDate) {
      setFormError("Name, description, manager and dates are required.");
      return;
    }
    if (creating) return;
    setCreating(true);
    setFormError("");
    try {
      await request("/api/projects", { method: "POST", body: JSON.stringify({ ...form, managerId, memberIds: form.memberIds }) });
      toast.success("Project created");
      setOpen(false);
      setForm({ name: "", description: "", managerId: "", memberIds: [], startDate: "", endDate: "", priority: "MEDIUM", status: "PLANNING" });
      await load();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not create project");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Projects"
        actions={
          canCreate ? (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button>New project</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create project</DialogTitle>
                </DialogHeader>
                <form className="space-y-3" onSubmit={createProject}>
                  <div className="space-y-1">
                    <Label required>Name</Label>
                    <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
                  </div>
                  <div className="space-y-1">
                    <Label required>Description</Label>
                    <Textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required />
                  </div>
                  <div className="space-y-1">
                    <Label required>Manager</Label>
                    <SearchableSelect
                      value={form.managerId || (role === "PROJECT_MANAGER" ? user?.id ?? "" : "")}
                      onChange={(managerId) => setForm({ ...form, managerId })}
                      placeholder="Select manager"
                      options={managers.map((manager) => ({ value: manager.id, label: manager.name }))}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Team members</Label>
                    <AssigneeSelect
                      members={teamMembers.map((member) => ({ id: member.id, name: member.name, role: member.role }))}
                      value={form.memberIds}
                      onChange={(memberIds) => setForm({ ...form, memberIds })}
                      searchPlaceholder="Search team members"
                      emptyLabel="No active team members available."
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label required>Start date</Label>
                      <DatePicker value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} required />
                    </div>
                    <div className="space-y-1">
                      <Label required>End date</Label>
                      <DatePicker value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} required />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Priority</Label>
                    <NativeSelect value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}>
                      {["LOW", "MEDIUM", "HIGH", "URGENT"].map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </NativeSelect>
                  </div>
                  {formError ? <p className="text-[13px] text-danger">{formError}</p> : null}
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" loading={creating}>
                      {creating ? "Creating..." : "Create"}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          ) : null
        }
      />
      <FilterBar>
        <SearchInput className="w-full max-w-xs" value={q} onChange={setQ} placeholder="Search projects" />
        <NativeSelect className="w-40" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All statuses</option>
          {["PLANNING", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"].map((item) => (
            <option key={item} value={item}>
              {statusLabel[item]}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect className="w-36" value={priority} onChange={(event) => setPriority(event.target.value)}>
          <option value="">All priorities</option>
          {["LOW", "MEDIUM", "HIGH", "URGENT"].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </NativeSelect>
        <NativeSelect className="w-44" value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="updatedAt">Recently updated</option>
          <option value="name">Name</option>
          <option value="endDate">Deadline</option>
          <option value="progress">Progress</option>
        </NativeSelect>
        <Button type="button" variant={view === "grid" ? "default" : "outline"} size="icon" onClick={() => setView("grid")} aria-label="Grid view">
          <LayoutGrid className="h-4 w-4" />
        </Button>
        <Button type="button" variant={view === "table" ? "default" : "outline"} size="icon" onClick={() => setView("table")} aria-label="Table view">
          <List className="h-4 w-4" />
        </Button>
      </FilterBar>
      {projectsQuery.isError ? <p className="text-sm text-danger">Projects could not be loaded.</p> : null}
      {view === "grid" ? (
        loading ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-40 animate-pulse rounded-lg bg-secondary" />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        )
      ) : (
        <DataTable
          loading={loading}
          selectable
          selectedIds={selected}
          onSelectedChange={setSelected}
          rows={items}
          emptyTitle="No projects found"
          emptyDescription="Create a project or adjust the current filters."
          columns={[
            { key: "name", header: "Project", sortable: true, sortValue: (row) => row.name, render: (row) => <Link href={`/projects/${row.id}`} className="font-medium hover:text-primary">{row.projectCode} · {row.name}</Link> },
            { key: "status", header: "Status", sortable: true, render: (row) => <StatusBadge status={row.status} /> },
            { key: "priority", header: "Priority", sortable: true, render: (row) => <PriorityBadge priority={row.priority} /> },
            { key: "manager", header: "Manager", sortValue: (row) => row.manager.name, sortable: true, render: (row) => row.manager.name },
            { key: "team", header: "Team", render: (row) => <AvatarGroup names={row.members.map((member) => member.user.name)} /> },
            { key: "dates", header: "Dates", render: (row) => `${formatDate(row.startDate)} – ${formatDate(row.endDate)}` },
            {
              key: "progress",
              header: "Progress",
              sortable: true,
              sortValue: (row) => row.progress,
              render: (row) => (
                <div className="min-w-28">
                  <ProgressBar value={row.progress} />
                  <p className="mt-1 text-[12px] text-muted">
                    {row.completedTasks ?? 0}/{row._count?.tasks ?? 0}
                  </p>
                </div>
              ),
            },
          ]}
        />
      )}
    </div>
  );
}

import { useParams } from "@/lib/router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { PriorityBadge } from "@/components/ui/priority-badge";
import { Avatar } from "@/components/ui/avatar-group";
import { DataTable } from "@/components/ui/data-table";
import { useApiQuery } from "@/hooks/use-api-query";
import { formatDate, roleLabel } from "@/lib/utils";

export default function TeamMemberPage() {
  const { id } = useParams<{ id: string }>();
  const userQuery = useApiQuery<any>(["users", id], id ? `/api/users/${id}` : null);
  const workloadQuery = useApiQuery<any>(["users", id, "workload"], id ? `/api/users/${id}/workload` : null);
  const user = userQuery.data;
  const workload = workloadQuery.data;

  if (!user) return <p className="text-sm text-muted">Loading profile...</p>;

  return (
    <div className="space-y-4">
      <PageHeader title={user.name} description={user.email} />
      <div className="flex items-center gap-3">
        <Avatar name={user.name} className="h-10 w-10" />
        <div>
          <p className="text-sm font-medium">{user.designation ?? "Team member"}</p>
          <p className="text-[13px] text-muted">{user.department ?? "—"}</p>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>Role: {roleLabel(user.role)}</p>
            <p>
              Status: <StatusBadge status={user.status} />
            </p>
            <p>Joined: {formatDate(user.joinedAt)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Workload</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>Assigned tasks: {user.assignedTasks?.length ?? 0}</p>
            <p>Completed: {user.completedTasks}</p>
            <p>Pending: {user.pendingTasks}</p>
            <p>Overdue: {workload?.overdue ?? 0}</p>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Assigned projects</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable<any>
            rows={(user.assignedProjects ?? []).map((project: any) => ({ ...project }))}
            emptyTitle="No assigned projects"
            emptyDescription="This member is not assigned to a project yet."
            columns={[
              { key: "name", header: "Project", sortable: true, render: (row) => `${row.projectCode} · ${row.name}` },
              { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
              { key: "progress", header: "Progress", render: (row) => `${row.progress}%` },
            ]}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Assigned tasks</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable<any>
            rows={user.assignedTasks ?? []}
            emptyTitle="No assigned tasks"
            emptyDescription="This member has no assigned tasks."
            columns={[
              { key: "title", header: "Task", sortable: true, render: (row) => `${row.taskCode} · ${row.title}` },
              { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
              { key: "priority", header: "Priority", render: (row) => <PriorityBadge priority={row.priority} /> },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}

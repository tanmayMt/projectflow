import { useEffect, useState } from "react";
import { Link } from "@/lib/router";
import { NativeSelect } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar } from "@/components/ui/filter-bar";
import { SearchInput } from "@/components/ui/search-input";
import { DataTable } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/status-badge";
import { Avatar } from "@/components/ui/avatar-group";
import { ProgressBar } from "@/components/ui/progress-bar";
import { useApi } from "@/hooks/use-api";
import { roleLabel } from "@/lib/utils";

export default function TeamPage() {
  const { request } = useApi();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const params = new URLSearchParams({ pageSize: "100", q });
    if (role) params.set("role", role);
    if (status) params.set("status", status);
    setLoading(true);
    request<any[]>(`/api/users?${params.toString()}`)
      .then(setUsers)
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [q, role, status, request]);

  return (
    <div className="space-y-4">
      <PageHeader title="Team Members" description="Faculty, coordinators and programme staff." />
      <FilterBar>
        <SearchInput className="w-full max-w-xs" value={q} onChange={setQ} placeholder="Search members" />
        <NativeSelect className="w-44" value={role} onChange={(event) => setRole(event.target.value)}>
          <option value="">All roles</option>
          <option value="ADMIN">Admin</option>
          <option value="PROJECT_MANAGER">Project Manager</option>
          <option value="TEAM_MEMBER">Team Member</option>
        </NativeSelect>
        <NativeSelect className="w-40" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="DEACTIVATED">Deactivated</option>
        </NativeSelect>
      </FilterBar>
      <DataTable
        loading={loading}
        rows={users}
        emptyTitle="No members found"
        emptyDescription="Adjust the current filters."
        columns={[
          {
            key: "name",
            header: "Member",
            sortable: true,
            sortValue: (row) => row.name,
            render: (row) => (
              <Link href={`/team/${row.id}`} className="flex items-center gap-2 hover:text-primary">
                <Avatar name={row.name} />
                <span>
                  <span className="block font-medium">{row.name}</span>
                  <span className="block text-[12px] text-muted">{row.designation ?? "—"}</span>
                </span>
              </Link>
            ),
          },
          { key: "role", header: "Role", sortable: true, render: (row) => roleLabel(row.role) },
          { key: "projects", header: "Assigned projects", sortable: true, sortValue: (row) => row._count?.memberships ?? 0, render: (row) => row._count?.memberships ?? 0 },
          { key: "tasks", header: "Assigned tasks", sortable: true, sortValue: (row) => row._count?.assignments ?? 0, render: (row) => row._count?.assignments ?? 0 },
          { key: "status", header: "Status", sortable: true, render: (row) => <StatusBadge status={row.status} /> },
          {
            key: "workload",
            header: "Workload",
            render: (row) => {
              const assigned = row._count?.assignments ?? 0;
              return (
                <div className="min-w-28">
                  <ProgressBar value={Math.min(100, assigned * 10)} />
                  <p className="mt-1 text-[12px] text-muted">{assigned} open assignments</p>
                </div>
              );
            },
          },
        ]}
      />
    </div>
  );
}

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { useSession } from "@/lib/auth";
import { useRouter } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { DataTable } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/status-badge";
import { useApi } from "@/hooks/use-api";
import { useApiQuery } from "@/hooks/use-api-query";
import { queryClient } from "@/lib/query-client";

export default function AdminUsersPage() {
  const { data } = useSession();
  const router = useRouter();
  const { request } = useApi();
  const usersQuery = useApiQuery<any[]>(["users", "admin"], "/api/users?pageSize=100");
  const users = usersQuery.data ?? [];
  const loading = usersQuery.isLoading && !usersQuery.data;
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "Member@123", role: "TEAM_MEMBER", designation: "", department: "" });

  useEffect(() => {
    if (data?.user?.role && data.user.role !== "ADMIN") router.replace("/dashboard");
  }, [data, router]);

  async function load() {
    await queryClient.invalidateQueries({ queryKey: ["users"] });
  }

  async function createUser(event: FormEvent) {
    event.preventDefault();
    setCreating(true);
    try {
      await request("/api/users", { method: "POST", body: JSON.stringify(form) });
      toast.success("User created");
      setForm({ name: "", email: "", password: "Member@123", role: "TEAM_MEMBER", designation: "", department: "" });
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create user");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="User Management" />
      <form className="grid gap-3 rounded-lg border border-border p-4 md:grid-cols-3" onSubmit={createUser}>
        <div className="space-y-1">
          <Label required>Name</Label>
          <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
        </div>
        <div className="space-y-1">
          <Label required>Email</Label>
          <Input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
        </div>
        <div className="space-y-1">
          <Label required>Password</Label>
          <Input value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required />
        </div>
        <div className="space-y-1">
          <Label>Role</Label>
          <NativeSelect value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
            <option value="TEAM_MEMBER">Team Member</option>
            <option value="PROJECT_MANAGER">Project Manager</option>
            <option value="ADMIN">Admin</option>
          </NativeSelect>
        </div>
        <div className="space-y-1">
          <Label>Designation</Label>
          <Input value={form.designation} onChange={(event) => setForm({ ...form, designation: event.target.value })} />
        </div>
        <div className="flex items-end">
          <Button type="submit" disabled={creating}>
            {creating ? "Adding..." : "Add user"}
          </Button>
        </div>
      </form>
      <DataTable
        loading={loading}
        rows={users}
        emptyTitle="No users"
        emptyDescription="Create the first account."
        columns={[
          {
            key: "name",
            header: "Name",
            sortable: true,
            render: (row) => (
              <span>
                <span className="block font-medium">{row.name}</span>
                <span className="block text-[12px] text-muted">{row.email}</span>
              </span>
            ),
          },
          {
            key: "role",
            header: "Role",
            render: (row) => (
              <NativeSelect
                value={row.role}
                onChange={async (event) => {
                  await request(`/api/users/${row.id}`, { method: "PATCH", body: JSON.stringify({ role: event.target.value }) });
                  toast.success("Role updated");
                  await load();
                }}
              >
                <option value="TEAM_MEMBER">Team Member</option>
                <option value="PROJECT_MANAGER">Project Manager</option>
                <option value="ADMIN">Admin</option>
              </NativeSelect>
            ),
          },
          { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
          {
            key: "actions",
            header: "Actions",
            render: (row) => (
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  const status = row.status === "ACTIVE" ? "DEACTIVATED" : "ACTIVE";
                  await request(`/api/users/${row.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
                  toast.success(`Account ${status.toLowerCase()}`);
                  await load();
                }}
              >
                {row.status === "ACTIVE" ? "Deactivate" : "Activate"}
              </Button>
            ),
          },
        ]}
      />
    </div>
  );
}

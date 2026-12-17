import { FormEvent, useEffect, useMemo, useState } from "react";
import { Badge, Shield, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/lib/auth";
import { useRouter } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search-input";
import { EmptyState } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { usePageActions } from "@/lib/page-actions";
import { useApi } from "@/hooks/use-api";
import { useApiQuery } from "@/hooks/use-api-query";
import { queryClient } from "@/lib/query-client";
import { cn, initials, roleLabel } from "@/lib/utils";

type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  designation?: string | null;
};

const avatarTones = [
  "bg-[#FFF7ED] text-[#9A3412] dark:bg-[#3A2418] dark:text-[#FDBA74]",
  "bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#1C2A44] dark:text-[#93C5FD]",
  "bg-[#EEF2FF] text-[#3730A3] dark:bg-[#27254A] dark:text-[#C7D2FE]",
  "bg-[#ECFDF5] text-[#065F46] dark:bg-[#163024] dark:text-[#86EFAC]",
];

function toneFor(name?: string) {
  const source = name ?? "";
  let hash = 0;
  for (const char of source) hash = (hash + char.charCodeAt(0)) % avatarTones.length;
  return avatarTones[hash];
}

export default function AdminUsersPage() {
  const { data } = useSession();
  const router = useRouter();
  const { request } = useApi();
  const usersQuery = useApiQuery<AdminUser[]>(["users", "admin"], "/api/users?pageSize=100");
  const users = usersQuery.data ?? [];
  const loading = usersQuery.isLoading && !usersQuery.data;
  const [creating, setCreating] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "TEAM_MEMBER", designation: "" });

  useEffect(() => {
    if (data?.user?.role && data.user.role !== "ADMIN") router.replace("/dashboard");
  }, [data, router]);

  const counts = useMemo(() => {
    return {
      total: users.length,
      admins: users.filter((user) => user.role === "ADMIN").length,
      managers: users.filter((user) => user.role === "PROJECT_MANAGER").length,
      members: users.filter((user) => user.role === "TEAM_MEMBER").length,
      active: users.filter((user) => user.status === "ACTIVE").length,
    };
  }, [users]);

  const filtered = users.filter((user) => {
    const needle = q.trim().toLowerCase();
    const matchesQuery = !needle || `${user.name} ${user.email} ${user.designation ?? ""}`.toLowerCase().includes(needle);
    const matchesRole = roleFilter === "all" || user.role === roleFilter;
    const matchesStatus = statusFilter === "all" || user.status === statusFilter;
    return matchesQuery && matchesRole && matchesStatus;
  });

  async function load() {
    await queryClient.invalidateQueries({ queryKey: ["users"] });
  }

  async function createUser(event: FormEvent) {
    event.preventDefault();
    setCreating(true);
    try {
      await request("/api/users", { method: "POST", body: JSON.stringify(form) });
      toast.success("Account created");
      setForm({ name: "", email: "", password: "", role: "TEAM_MEMBER", designation: "" });
      setPanelOpen(false);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create user");
    } finally {
      setCreating(false);
    }
  }

  usePageActions(
    <Button size="sm" onClick={() => setPanelOpen((open) => !open)}>
      <UserPlus className="h-3.5 w-3.5" />
      Add User
    </Button>,
    [],
  );

  const summary = [
    { label: "Total Users", value: counts.total, icon: Users, tone: "bg-[#FFF7ED] text-[#9A3412] dark:bg-[#3A2418] dark:text-[#FDBA74]" },
    { label: "Admins", value: counts.admins, icon: Shield, tone: "bg-[#EEF2FF] text-[#3730A3] dark:bg-[#27254A] dark:text-[#C7D2FE]" },
    { label: "Project Managers", value: counts.managers, icon: Users, tone: "bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#1C2A44] dark:text-[#93C5FD]" },
    { label: "Team Members", value: counts.members, icon: Badge, tone: "bg-[#ECFDF5] text-[#065F46] dark:bg-[#163024] dark:text-[#86EFAC]" },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <PageHeader title="User Management" description="Manage workspace accounts, role permissions, and active status across Suro Bharati." />
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--success)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--success-dot)]" />
            {counts.active} Active Accounts
          </span>
        </div>
        <Button size="sm" className="md:hidden self-start" onClick={() => setPanelOpen(true)}>
          <UserPlus className="h-3.5 w-3.5" />
          Add User
        </Button>
      </div>

      {panelOpen ? (
        <section aria-label="Add Workspace User" className="flex flex-col gap-3.5 rounded-xl border border-border bg-secondary/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold text-foreground">Create New Account</h2>
            </div>
            <button type="button" className="rounded-md p-1 text-muted hover:bg-card hover:text-foreground" aria-label="Close panel" onClick={() => setPanelOpen(false)}>
              <X className="h-4 w-4" />
            </button>
          </div>
          <form className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={createUser}>
            <div>
              <Label required>Full Name</Label>
              <Input className="mt-1 h-9 text-xs" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Priya Kulkarni" required />
            </div>
            <div>
              <Label required>Work Email</Label>
              <Input className="mt-1 h-9 text-xs" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="priya@projectflow.demo" required />
            </div>
            <div>
              <Label required>Temporary Password</Label>
              <Input className="mt-1 h-9 text-xs" type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Minimum 8 characters" required minLength={8} />
            </div>
            <div>
              <Label>Role</Label>
              <NativeSelect className="mt-1 h-9 text-xs" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
                <option value="TEAM_MEMBER">Team Member</option>
                <option value="PROJECT_MANAGER">Project Manager</option>
                <option value="ADMIN">Admin</option>
              </NativeSelect>
            </div>
            <div>
              <Label>Designation</Label>
              <Input className="mt-1 h-9 text-xs" value={form.designation} onChange={(event) => setForm({ ...form, designation: event.target.value })} placeholder="e.g. Vocal Faculty Coordinator" />
            </div>
            <div className="flex items-center gap-2">
              <Button type="submit" size="sm" loading={creating}>
                Create Account
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setPanelOpen(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      <section aria-label="Account Summary" className="grid grid-cols-2 items-stretch gap-3.5 lg:grid-cols-4">
        {summary.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 shadow-[var(--shadow-card)]">
              <div>
                <p className="text-[11px] font-medium text-muted">{card.label}</p>
                <p className="mt-0.5 text-xl font-semibold tabular-nums text-foreground">{card.value}</p>
              </div>
              <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", card.tone)}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
          );
        })}
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Role filter">
          {[
            { key: "all", label: `All (${counts.total})` },
            { key: "ADMIN", label: `Admin (${counts.admins})` },
            { key: "PROJECT_MANAGER", label: `Project Manager (${counts.managers})` },
            { key: "TEAM_MEMBER", label: `Team Member (${counts.members})` },
          ].map((tab) => {
            const selected = roleFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selected}
                className={cn(
                  "h-8 rounded-lg px-3 text-xs font-medium transition-colors",
                  selected ? "bg-primary text-white shadow-[var(--shadow-card)]" : "bg-secondary text-muted hover:text-foreground",
                )}
                onClick={() => setRoleFilter(tab.key)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput className="w-full sm:w-56" value={q} onChange={setQ} placeholder="Search users, emails..." inputClassName="h-8 text-xs" />
          <NativeSelect className="h-8 w-auto min-w-[8.5rem] text-xs" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status">
            <option value="all">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="DEACTIVATED">Deactivated</option>
            <option value="INACTIVE">Inactive</option>
          </NativeSelect>
        </div>
      </div>

      <section aria-label="User Directory" className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-secondary/70 text-[11px] font-semibold uppercase tracking-wider text-muted">
                <th className="px-4 py-2.5">User</th>
                <th className="px-4 py-2.5">Designation</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-xs">
              {loading
                ? Array.from({ length: 6 }).map((_, index) => (
                    <tr key={index}>
                      <td className="px-4 py-3" colSpan={5}>
                        <Skeleton className="h-8 w-full" />
                      </td>
                    </tr>
                  ))
                : null}
              {!loading && !filtered.length ? (
                <tr>
                  <td className="px-4 py-8" colSpan={5}>
                    <EmptyState title="No users" description="No accounts match the current filters." />
                  </td>
                </tr>
              ) : null}
              {!loading
                ? filtered.map((row) => {
                    const active = row.status === "ACTIVE";
                    return (
                      <tr key={row.id} className="transition-colors hover:bg-secondary/40">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className={cn("flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold", toneFor(row.name))}>
                              {initials(row.name)}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-foreground">{row.name}</p>
                              <p className="text-[11px] text-muted">{row.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted">{row.designation || "—"}</td>
                        <td className="px-4 py-3">
                          <NativeSelect
                            aria-label={`Role for ${row.name}`}
                            className="h-8 w-auto min-w-[9.5rem] bg-secondary text-xs"
                            value={row.role}
                            disabled={row.id === data?.user?.id}
                            onChange={async (event) => {
                              try {
                                await request(`/api/users/${row.id}`, { method: "PATCH", body: JSON.stringify({ role: event.target.value }) });
                                toast.success("Role updated");
                                await load();
                              } catch (error) {
                                toast.error(error instanceof Error ? error.message : "Could not update role");
                              }
                            }}
                          >
                            <option value="ADMIN">Admin</option>
                            <option value="PROJECT_MANAGER">Project Manager</option>
                            <option value="TEAM_MEMBER">Team Member</option>
                          </NativeSelect>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
                              active ? "bg-[var(--success-soft)] text-[var(--success)]" : "bg-secondary text-muted",
                            )}
                          >
                            <span className={cn("h-1.5 w-1.5 rounded-full", active ? "bg-[var(--success-dot)]" : "bg-[var(--border-strong)]")} />
                            {active ? "Active" : roleLabel(row.status)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={row.id === data?.user?.id}
                            onClick={async () => {
                              const status = active ? "DEACTIVATED" : "ACTIVE";
                              try {
                                await request(`/api/users/${row.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
                                toast.success(status === "ACTIVE" ? "Account reactivated" : "Account deactivated");
                                await load();
                              } catch (error) {
                                toast.error(error instanceof Error ? error.message : "Could not update account status");
                              }
                            }}
                          >
                            {active ? "Deactivate" : "Reactivate"}
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

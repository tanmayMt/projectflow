import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileUp,
  ListPlus,
  Shield,
  UserPlus,
  ClipboardCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/hooks/use-api";
import { useApiMetaQuery, useApiQuery } from "@/hooks/use-api-query";
import { useSession } from "@/lib/auth";
import { useRouter } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search-input";
import { EmptyState } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { usePageActions } from "@/lib/page-actions";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn, formatDateTime, initials } from "@/lib/utils";

type ActivityItem = {
  id: string;
  summary: string;
  action: string;
  createdAt: string;
  actor?: { id: string; name: string } | null;
  project?: { id: string; name: string; projectCode?: string } | null;
};

type UserOption = { id: string; name: string };

const PAGE_SIZE = 10;

const categories = [
  { key: "all", label: "All Events" },
  { key: "task", label: "Tasks" },
  { key: "member", label: "Members" },
  { key: "document", label: "Documents" },
  { key: "security", label: "Security" },
] as const;

const actionLabels: Record<string, string> = {
  TASK_CREATED: "Task Created",
  TASK_UPDATED: "Task Updated",
  TASK_ASSIGNED: "Task Assigned",
  TASK_REASSIGNED: "Task Reassigned",
  TASK_STATUS_CHANGED: "Status Changed",
  TASK_SUBMITTED_FOR_REVIEW: "Submitted for Review",
  TASK_APPROVED: "Task Approved",
  TASK_REJECTED: "Changes Requested",
  TASK_DELETED: "Task Deleted",
  SUBTASK_UPDATED: "Checklist Updated",
  COMMENT_ADDED: "Comment Added",
  PROGRESS_UPDATED: "Progress Updated",
  PROJECT_CREATED: "Project Created",
  PROJECT_UPDATED: "Project Updated",
  PROJECT_ARCHIVED: "Project Archived",
  PROJECT_DELETED: "Project Deleted",
  PROJECT_MEMBER_ADDED: "Member Added",
  PROJECT_MEMBER_REMOVED: "Member Removed",
  DOCUMENT_UPLOADED: "Document Uploaded",
  DOCUMENT_RENAMED: "Document Renamed",
  DOCUMENT_DELETED: "Document Deleted",
  USER_CREATED: "User Created",
  USER_UPDATED: "User Updated",
  USER_ROLE_CHANGED: "Role Updated",
  USER_STATUS_CHANGED: "Account Status Updated",
  PASSWORD_CHANGED: "Password Changed",
  DISCUSSION_ADDED: "Discussion Posted",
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

function categoryOf(action: string) {
  if (action.startsWith("TASK_") || action === "SUBTASK_UPDATED" || action === "COMMENT_ADDED" || action === "PROGRESS_UPDATED") return "task";
  if (action.startsWith("DOCUMENT_")) return "document";
  if (action === "USER_ROLE_CHANGED" || action === "USER_STATUS_CHANGED" || action === "PASSWORD_CHANGED") return "security";
  return "member";
}

function EventIcon({ action }: { action: string }) {
  const category = categoryOf(action);
  const className = "h-3.5 w-3.5";
  if (action === "TASK_APPROVED") {
    return (
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#065F46] dark:bg-[#163024] dark:text-[#86EFAC]">
        <CheckCircle2 className={className} />
      </span>
    );
  }
  if (action === "TASK_SUBMITTED_FOR_REVIEW") {
    return (
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#1C2A44] dark:text-[#93C5FD]">
        <ClipboardCheck className={className} />
      </span>
    );
  }
  if (category === "task") {
    return (
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#1C2A44] dark:text-[#93C5FD]">
        <ListPlus className={className} />
      </span>
    );
  }
  if (category === "document") {
    return (
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF7ED] text-[#9A3412] dark:bg-[#3A2418] dark:text-[#FDBA74]">
        <FileUp className={className} />
      </span>
    );
  }
  if (category === "security") {
    return (
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--warning-soft)] text-[var(--warning)]">
        <Shield className={className} />
      </span>
    );
  }
  return (
    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#3730A3] dark:bg-[#27254A] dark:text-[#C7D2FE]">
      <UserPlus className={className} />
    </span>
  );
}

function actionClass(action: string) {
  const category = categoryOf(action);
  if (action === "TASK_APPROVED") return "bg-[#ECFDF5] text-[#065F46] dark:bg-[#163024] dark:text-[#86EFAC]";
  if (category === "task") return "bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#1C2A44] dark:text-[#93C5FD]";
  if (category === "document") return "bg-[#FFF7ED] text-[#9A3412] dark:bg-[#3A2418] dark:text-[#FDBA74]";
  if (category === "security") return "bg-[var(--warning-soft)] text-[var(--warning)]";
  return "bg-[#EEF2FF] text-[#3730A3] dark:bg-[#27254A] dark:text-[#C7D2FE]";
}

export default function ActivityLogsPage() {
  const { data } = useSession();
  const { requestWithMeta } = useApi();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<(typeof categories)[number]["key"]>("all");
  const [actorId, setActorId] = useState("all");
  const [days, setDays] = useState("7");
  const [page, setPage] = useState(1);
  const debouncedQ = useDebouncedValue(q, 250);
  const usersQuery = useApiQuery<UserOption[]>(["users", "activity-actors"], "/api/users?pageSize=100", { staleTime: 60_000 });
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(PAGE_SIZE),
    category,
    days,
  });
  if (debouncedQ.trim()) params.set("q", debouncedQ.trim());
  if (actorId !== "all") params.set("actorId", actorId);
  const activityQuery = useApiMetaQuery<ActivityItem[]>(["activity", "admin", params.toString()], `/api/activity/admin?${params.toString()}`);
  const items = activityQuery.data?.data ?? [];
  const meta = activityQuery.data?.meta as
    | { page: number; pageSize: number; total: number; totalPages: number; counts?: Record<string, number> }
    | undefined;
  const counts = meta?.counts ?? { all: 0, task: 0, member: 0, document: 0, security: 0 };
  const total = Number(meta?.total ?? 0);
  const pageCount = Number(meta?.totalPages ?? 1);
  const loading = activityQuery.isLoading && !activityQuery.data;
  const users = usersQuery.data ?? [];

  useEffect(() => {
    if (data?.user?.role && data.user.role !== "ADMIN") router.replace("/dashboard");
  }, [data, router]);

  useEffect(() => {
    setPage(1);
  }, [debouncedQ, category, actorId, days]);

  async function exportLogs() {
    try {
      const rows: ActivityItem[] = [];
      let exportPage = 1;
      let exportPages = 1;
      do {
        const exportParams = new URLSearchParams({
          page: String(exportPage),
          pageSize: "100",
          category,
          days,
        });
        if (debouncedQ.trim()) exportParams.set("q", debouncedQ.trim());
        if (actorId !== "all") exportParams.set("actorId", actorId);
        const result = await requestWithMeta<ActivityItem[]>(`/api/activity/admin?${exportParams.toString()}`);
        rows.push(...(result.data ?? []));
        exportPages = Number((result.meta as { totalPages?: number } | undefined)?.totalPages ?? 1);
        exportPage += 1;
      } while (exportPage <= exportPages);
      const csv = [
        ["Event", "Actor", "Action", "When"].join(","),
        ...rows.map((row) =>
          [row.summary, row.actor?.name ?? "", actionLabels[row.action] ?? row.action, formatDateTime(row.createdAt)]
            .map((value) => `"${String(value).replaceAll('"', '""')}"`)
            .join(","),
        ),
      ].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "projectflow-activity-logs.csv";
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success("Audit log CSV prepared for export.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not export activity logs");
    }
  }

  const exportControl = useMemo(
    () => (
      <Button size="sm" onClick={() => void exportLogs()}>
        <Download className="h-3.5 w-3.5" />
        Export Logs
      </Button>
    ),
    [actorId, category, days, debouncedQ, requestWithMeta],
  );

  usePageActions(exportControl, [exportControl]);

  const start = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const end = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <PageHeader
            title="Activity Logs"
            description="Chronological audit trail of task approvals, member assignments, and workspace events."
          />
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--success)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--success-dot)]" />
            Audit Trail Live
          </span>
        </div>
        <div className="md:hidden">
          <Button size="sm" onClick={() => void exportLogs()}>
            <Download className="h-3.5 w-3.5" />
            Export Logs
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Event category">
          {categories.map((item) => {
            const selected = category === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={selected}
                className={cn(
                  "h-8 rounded-lg px-3 text-xs font-medium transition-colors",
                  selected ? "bg-primary text-white shadow-[var(--shadow-card)]" : "bg-secondary text-muted hover:text-foreground",
                )}
                onClick={() => setCategory(item.key)}
              >
                {item.label} ({counts[item.key] ?? 0})
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput className="w-full min-w-[12rem] sm:w-56" value={q} onChange={setQ} placeholder="Search events, actors..." inputClassName="h-8 text-xs" />
          <NativeSelect className="h-8 w-auto min-w-[9rem] text-xs" value={actorId} onChange={(event) => setActorId(event.target.value)} aria-label="Filter by actor">
            <option value="all">All actors</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect className="h-8 w-auto min-w-[8.5rem] text-xs" value={days} onChange={(event) => setDays(event.target.value)} aria-label="Timeframe">
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="all">All time</option>
          </NativeSelect>
        </div>
      </div>

      <section aria-label="Audit Trail Table" className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-secondary/70 text-[11px] font-semibold uppercase tracking-wider text-muted">
                <th className="px-4 py-2.5">Event</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5 text-right">When</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-xs">
              {loading
                ? Array.from({ length: 6 }).map((_, index) => (
                    <tr key={index}>
                      <td className="px-4 py-3" colSpan={4}>
                        <Skeleton className="h-7 w-full" />
                      </td>
                    </tr>
                  ))
                : null}
              {!loading && !items.length ? (
                <tr>
                  <td className="px-4 py-8" colSpan={4}>
                    <EmptyState title="No activity" description="Organisation events will appear here for the current filters." />
                  </td>
                </tr>
              ) : null}
              {!loading
                ? items.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-secondary/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <EventIcon action={item.action} />
                          <span className="text-foreground">{item.summary}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className={cn("flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold", toneFor(item.actor?.name))}>
                            {initials(item.actor?.name)}
                          </span>
                          <span className="font-medium text-foreground">{item.actor?.name ?? "—"}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", actionClass(item.action))}>
                          {actionLabels[item.action] ?? item.action}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-muted">{formatDateTime(item.createdAt)}</td>
                    </tr>
                  ))
                : null}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-2.5 border-t border-border bg-secondary/40 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
          <span className="tabular-nums text-muted">
            Showing {start}–{end} of {total} events · Page {page} of {pageCount}
          </span>
          <div className="flex items-center gap-1.5">
            <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
              Previous
            </Button>
            {Array.from({ length: pageCount }, (_, index) => index + 1)
              .filter((value) => value === 1 || value === pageCount || Math.abs(value - page) <= 1)
              .map((value, index, list) => (
                <span key={value} className="flex items-center gap-1.5">
                  {index > 0 && list[index - 1] !== value - 1 ? <span className="px-1 text-muted">…</span> : null}
                  <button
                    type="button"
                    className={cn(
                      "h-7 w-7 rounded-md text-xs tabular-nums",
                      value === page ? "bg-primary font-medium text-white" : "border border-border bg-card text-foreground hover:bg-secondary",
                    )}
                    onClick={() => setPage(value)}
                  >
                    {value}
                  </button>
                </span>
              ))}
            <Button type="button" variant="outline" size="sm" disabled={page >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>
              Next
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

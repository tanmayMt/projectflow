import { useEffect, useState } from "react";
import { useApiQuery } from "@/hooks/use-api-query";
import { useSession } from "@/lib/auth";
import { useRouter } from "@/lib/router";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar } from "@/components/ui/filter-bar";
import { SearchInput } from "@/components/ui/search-input";
import { DataTable } from "@/components/ui/data-table";
import { formatDateTime } from "@/lib/utils";

export default function ActivityLogsPage() {
  const { data } = useSession();
  const router = useRouter();
  const [q, setQ] = useState("");
  const activityQuery = useApiQuery<any[]>(["activity", "admin"], "/api/activity/admin?pageSize=100");
  const items = activityQuery.data ?? [];
  const loading = activityQuery.isLoading && !activityQuery.data;

  useEffect(() => {
    if (data?.user?.role && data.user.role !== "ADMIN") router.replace("/dashboard");
  }, [data, router]);

  const filtered = items.filter((item) => {
    const needle = q.trim().toLowerCase();
    if (!needle) return true;
    return `${item.summary} ${item.action} ${item.actor?.name ?? ""}`.toLowerCase().includes(needle);
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Activity Logs" />
      <FilterBar>
        <SearchInput className="w-full max-w-xs" value={q} onChange={setQ} placeholder="Search activity" />
      </FilterBar>
      <DataTable
        loading={loading}
        rows={filtered}
        emptyTitle="No activity"
        emptyDescription="Organisation events will appear here."
        columns={[
          { key: "summary", header: "Event", sortable: true, render: (row) => row.summary },
          { key: "actor", header: "Actor", render: (row) => row.actor?.name ?? "—" },
          { key: "action", header: "Action", sortable: true, render: (row) => row.action },
          { key: "createdAt", header: "When", sortable: true, sortValue: (row) => row.createdAt, render: (row) => formatDateTime(row.createdAt) },
        ]}
      />
    </div>
  );
}

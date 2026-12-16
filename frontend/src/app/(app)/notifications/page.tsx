import { useRouter } from "@/lib/router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty";
import { PageHeader } from "@/components/ui/page-header";
import { useApi } from "@/hooks/use-api";
import { formatDateTime } from "@/lib/utils";

export default function NotificationsPage() {
  const { request, requestWithMeta } = useApi();
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);

  async function load() {
    const payload = await requestWithMeta<any[]>("/api/notifications?pageSize=50");
    setItems(payload.data);
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, [request]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Notifications"
        actions={
          <Button
            variant="outline"
            onClick={async () => {
              await request("/api/notifications/read-all", { method: "POST" });
              await load();
            }}
          >
            Mark all as read
          </Button>
        }
      />
      {!items.length ? <EmptyState title="No notifications" description="You are all caught up." /> : null}
      <div className="space-y-2">
        {items.map((item) => (
          <button
            key={item.id}
            className={`w-full rounded-lg border px-3 py-3 text-left ${item.read ? "border-border bg-card" : "border-primary/30 bg-secondary"}`}
            onClick={async () => {
              await request(`/api/notifications/${item.id}/read`, { method: "POST" });
              if (item.href) router.push(item.href);
              else await load();
            }}
          >
            <p className="text-sm font-medium">{item.title}</p>
            <p className="text-sm text-muted">{item.message}</p>
            <p className="text-[12px] text-muted">{formatDateTime(item.createdAt)}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

import { useRouter } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty";
import { PageHeader } from "@/components/ui/page-header";
import { useApi } from "@/hooks/use-api";
import { useApiMetaQuery } from "@/hooks/use-api-query";
import { queryClient } from "@/lib/query-client";
import { notificationHref, type AppNotification } from "@/lib/notifications";
import { formatDateTime } from "@/lib/utils";
import { useSession } from "@/lib/auth";
import { notificationAllowed, useNotificationPrefs } from "@/lib/notification-prefs";

export default function NotificationsPage() {
  const { request } = useApi();
  const { data } = useSession();
  const router = useRouter();
  const notificationsQuery = useApiMetaQuery<AppNotification[]>(["notifications", "page"], "/api/notifications?pageSize=50", {
    staleTime: 5_000,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });
  const prefs = useNotificationPrefs(data?.user?.id);
  const items = (notificationsQuery.data?.data ?? []).filter((item) => notificationAllowed(item.type, prefs));
  const unread = items.filter((item) => !item.read).length;

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["notifications"] });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Notifications"
        description={unread > 0 ? `${unread} unread` : "You are all caught up."}
        actions={
          <Button
            variant="outline"
            disabled={unread === 0}
            onClick={async () => {
              await request("/api/notifications/read-all", { method: "POST" });
              await refresh();
            }}
          >
            Mark all as read
          </Button>
        }
      />
      {!items.length ? <EmptyState title="No notifications" description="You are all caught up." /> : null}
      <div className="space-y-2">
        {items.map((item) => (
          <div
            key={item.id}
            className={`flex flex-col gap-2 rounded-lg border px-3 py-3 sm:flex-row sm:items-start sm:justify-between ${item.read ? "border-border bg-card" : "border-primary/30 bg-secondary"}`}
          >
            <button
              type="button"
              className="min-w-0 flex-1 text-left"
              onClick={async () => {
                if (!item.read) {
                  await request(`/api/notifications/${item.id}/read`, { method: "POST" });
                  await refresh();
                }
                router.push(notificationHref(item));
              }}
            >
              <span className="flex items-start justify-between gap-3">
                <span className="text-sm font-medium text-foreground">{item.title}</span>
                <span className={`shrink-0 text-[11px] font-medium uppercase tracking-wide ${item.read ? "text-muted" : "text-primary"}`}>
                  {item.read ? "Read" : "Unread"}
                </span>
              </span>
              <span className="mt-1 block text-sm text-muted">{item.message}</span>
              <span className="mt-1 block text-[12px] text-muted">{formatDateTime(item.createdAt)}</span>
            </button>
            {!item.read ? (
              <Button
                variant="outline"
                className="self-start"
                onClick={async () => {
                  await request(`/api/notifications/${item.id}/read`, { method: "POST" });
                  await refresh();
                }}
              >
                Mark read
              </Button>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

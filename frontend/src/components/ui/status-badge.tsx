import { Badge } from "@/components/ui/badge";
import { statusClass, statusLabel } from "@/lib/utils";

export function StatusBadge({ status }: { status?: string | null }) {
  if (!status) return <Badge>Unknown</Badge>;
  return <Badge className={statusClass[status] ?? "bg-secondary text-foreground"}>{statusLabel[status] ?? status}</Badge>;
}

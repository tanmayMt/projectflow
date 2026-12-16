import { Badge } from "@/components/ui/badge";
import { priorityClass } from "@/lib/utils";

export function PriorityBadge({ priority }: { priority?: string | null }) {
  if (!priority) return <Badge>Unspecified</Badge>;
  return <Badge className={priorityClass[priority] ?? "bg-secondary text-foreground"}>{priority}</Badge>;
}

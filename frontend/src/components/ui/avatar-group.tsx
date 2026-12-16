import { initials } from "@/lib/utils";
import { cn } from "@/lib/utils";

export function Avatar({ name, className }: { name?: string; className?: string }) {
  return (
    <span className={cn("inline-flex h-7 w-7 items-center justify-center rounded-full border border-card bg-secondary text-[10px] font-semibold text-foreground", className)}>
      {initials(name)}
    </span>
  );
}

export function AvatarGroup({ names, limit = 3 }: { names: string[]; limit?: number }) {
  const visible = names.slice(0, limit);
  const extra = names.length - visible.length;
  return (
    <div className="flex items-center">
      {visible.map((name, index) => (
        <span key={`${name}-${index}`} className={cn(index > 0 && "-ml-1.5")}>
          <Avatar name={name} />
        </span>
      ))}
      {extra > 0 ? <span className="ml-1 text-[11px] text-muted">+{extra}</span> : null}
    </div>
  );
}

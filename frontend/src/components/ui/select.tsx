import { cn } from "@/lib/utils";

export function NativeSelect({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-9 w-full rounded-[6px] border border-border bg-card px-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-[var(--ring)]",
        className,
      )}
      {...props}
    />
  );
}

export const Dropdown = NativeSelect;

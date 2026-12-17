import { cn } from "@/lib/utils";

export function BrandLogo({
  variant = "full",
  className,
}: {
  variant?: "full" | "mark";
  className?: string;
}) {
  if (variant === "mark") {
    return (
      <span className={cn("brand-mark", className)} aria-hidden="true">
        <img src="/logo/favicon.png" alt="" width={1254} height={1254} decoding="async" draggable={false} />
      </span>
    );
  }

  return (
    <span className={cn("brand-logo-plate", className)}>
      <span className="brand-logo" aria-hidden="true">
        <img src="/logo/logo.png" alt="" width={2172} height={724} decoding="async" draggable={false} />
      </span>
    </span>
  );
}

import { History, Lock, ShieldCheck } from "lucide-react";
import { Link, usePathname } from "@/lib/router";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

function BrandMark() {
  return (
    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary shadow-[var(--shadow-card)]" aria-hidden="true">
      <svg className="h-4 w-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <path d="M14 17.5h7" />
        <path d="M17.5 14v7" />
      </svg>
    </div>
  );
}

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const signIn = pathname === "/login";

  return (
    <div className="auth-backdrop flex min-h-screen flex-col justify-between p-5 sm:p-8">
      <header className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BrandMark />
          <div className="flex flex-col">
            <span className="text-sm font-semibold leading-tight tracking-tight">ProjectFlow</span>
            <span className="text-[11px] font-medium leading-tight text-muted">Suro Bharati Sangeet Kala Kendra</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted shadow-[var(--shadow-card)] sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--success-dot)]" />
            All systems operational
          </span>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[432px] flex-col gap-4 py-6">
        <div className="auth-outer rounded-2xl border border-border bg-card/75 p-1.5">
          <div className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6 sm:p-7">
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-border/70 bg-secondary p-1">
              <Link
                href="/login"
                className={cn(
                  "inline-flex h-8 items-center justify-center rounded-md text-xs transition-colors",
                  signIn ? "bg-card font-semibold text-foreground shadow-[var(--shadow-card)]" : "font-medium text-muted hover:text-foreground",
                )}
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className={cn(
                  "inline-flex h-8 items-center justify-center rounded-md text-xs transition-colors",
                  !signIn ? "bg-card font-semibold text-foreground shadow-[var(--shadow-card)]" : "font-medium text-muted hover:text-foreground",
                )}
              >
                Create account
              </Link>
            </div>

            <div className="flex flex-col gap-1">
              <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
              <p className="text-xs text-muted">{subtitle}</p>
            </div>

            {children}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-muted">
          <span className="flex items-center gap-1">
            <Lock className="h-3.5 w-3.5 text-success" />
            256-bit TLS
          </span>
          <span>·</span>
          <span className="flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5" />
            Role-based access
          </span>
          <span>·</span>
          <span className="flex items-center gap-1">
            <History className="h-3.5 w-3.5" />
            Audit logged
          </span>
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-[1120px] items-center justify-center text-[11px] text-muted sm:justify-start">
        <span>© 2026 ProjectFlow · Suro Bharati Sangeet Kala Kendra</span>
      </footer>
    </div>
  );
}

export function AuthLabel({ htmlFor, required, children }: { htmlFor?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="text-xs font-medium text-foreground">
      {children}
      {required ? <span className="ml-0.5 text-primary">*</span> : null}
    </label>
  );
}

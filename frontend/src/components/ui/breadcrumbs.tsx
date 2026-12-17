import { ChevronRight } from "lucide-react";
import { Link } from "@/lib/router";

const labels: Record<string, string> = {
  dashboard: "Dashboard",
  projects: "Projects",
  tasks: "My Tasks",
  board: "Task Board",
  calendar: "Calendar",
  team: "Team Members",
  communication: "Communication",
  documents: "Documents",
  reports: "Reports",
  notifications: "Notifications",
  profile: "My Profile",
  settings: "Settings",
  admin: "Administration",
  users: "User Management",
  activity: "Activity Logs",
};

export function breadcrumbLabel(part: string) {
  return labels[part] ?? (part.length > 12 ? "Details" : part);
}

export function currentPageLabel(pathname: string) {
  const parts = pathname.split("/").filter(Boolean);
  return parts.length ? breadcrumbLabel(parts[parts.length - 1]) : "Workspace";
}

export function Breadcrumbs({ pathname }: { pathname: string }) {
  const parts = pathname.split("/").filter(Boolean);
  if (!parts.length) return null;

  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs">
      {parts.map((part, index) => {
        const href = `/${parts.slice(0, index + 1).join("/")}`;
        const last = index === parts.length - 1;
        const label = breadcrumbLabel(part);
        return (
          <span key={href} className="flex min-w-0 items-center gap-1.5">
            {index > 0 ? <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden /> : null}
            {last ? (
              <span className="truncate font-medium text-foreground">{label}</span>
            ) : (
              <Link href={href} className="truncate text-muted hover:text-foreground">
                {label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}

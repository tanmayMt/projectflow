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

export function Breadcrumbs({ pathname }: { pathname: string }) {
  const parts = pathname.split("/").filter(Boolean);
  if (!parts.length) return null;

  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1 text-[13px] text-muted md:flex">
      {parts.map((part, index) => {
        const href = `/${parts.slice(0, index + 1).join("/")}`;
        const last = index === parts.length - 1;
        const label = labels[part] ?? (part.length > 12 ? "Details" : part);
        return (
          <span key={href} className="flex min-w-0 items-center gap-1">
            {index > 0 ? <span>/</span> : null}
            {last ? <span className="truncate text-foreground">{label}</span> : <Link href={href} className="truncate hover:text-foreground">{label}</Link>}
          </span>
        );
      })}
    </nav>
  );
}

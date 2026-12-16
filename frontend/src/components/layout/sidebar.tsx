import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  FileText,
  FolderKanban,
  Kanban,
  LayoutDashboard,
  MessageSquare,
  ScrollText,
  Settings,
  Shield,
  Users,
  ChevronsUpDown,
  PanelLeftClose,
  PanelLeftOpen,
  Moon,
  Sun,
  X,
} from "lucide-react";
import { Link, usePathname, useRouter } from "@/lib/router";
import { useSession } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Avatar } from "@/components/ui/avatar-group";
import { useTheme } from "@/lib/theme";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn, roleLabel } from "@/lib/utils";

const workspace = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/tasks", label: "My Tasks", icon: ClipboardList },
  { href: "/board", label: "Task Board", icon: Kanban },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/team", label: "Team Members", icon: Users },
  { href: "/communication", label: "Communication", icon: MessageSquare },
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/reports", label: "Reports", icon: BarChart3 },
];

const administration = [
  { href: "/admin/users", label: "User Management", icon: Shield },
  { href: "/admin/activity", label: "Activity Logs", icon: ScrollText },
];

export function Sidebar({
  collapsed,
  onToggle,
  navQuery,
  onNavQuery,
  onNavigate,
  onClose,
  onLogout,
}: {
  collapsed: boolean;
  onToggle: () => void;
  navQuery: string;
  onNavQuery: (value: string) => void;
  onNavigate?: () => void;
  onClose?: () => void;
  onLogout: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { data } = useSession();
  const { theme, setTheme } = useTheme();
  const dark = theme === "dark" || (theme === "system" && typeof document !== "undefined" && document.documentElement.classList.contains("dark"));
  const query = navQuery.trim().toLowerCase();

  const filterItems = <T extends { label: string }>(items: T[]) =>
    query ? items.filter((item) => item.label.toLowerCase().includes(query)) : items;

  const NavLink = ({ href, label, icon: Icon }: { href: string; label: string; icon: typeof LayoutDashboard }) => {
    const active = pathname === href || pathname.startsWith(`${href}/`);
    return (
      <Link
        href={href}
        onClick={onNavigate}
        title={collapsed ? label : undefined}
        aria-label={label}
        className={cn(
          "flex h-[37px] items-center gap-2 rounded-[6px] px-2 text-[13px] font-medium text-muted transition-colors duration-150 hover:bg-card/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
          active && "border border-border/80 bg-card text-foreground shadow-[var(--shadow-card)]",
          collapsed && "justify-center px-0",
        )}
      >
        <Icon className={cn("h-[18px] w-[18px] shrink-0", active && "text-primary")} />
        {!collapsed ? <span className="truncate">{label}</span> : null}
      </Link>
    );
  };

  return (
    <aside className={cn("flex h-screen flex-col bg-sidebar px-2 py-2 transition-[width] duration-200", collapsed ? "w-16" : "w-[236px]")}>
      <div className={cn("flex items-center gap-1.5 px-1 pt-0.5", collapsed && "flex-col items-center justify-center px-0")}>
        <Link href="/dashboard" className="flex min-w-0 items-center gap-2" onClick={onNavigate}>
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white shadow-[var(--shadow-card)]">PF</span>
          {!collapsed ? (
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold leading-tight">ProjectFlow</span>
              <span className="truncate text-[11px] leading-tight text-muted">Suro Bharati</span>
            </span>
          ) : null}
        </Link>
        {onClose ? (
          <Button type="button" variant="ghost" size="icon" className="ml-auto h-[31px] w-[31px] rounded-[6px] lg:hidden" onClick={onClose} aria-label="Close navigation" title="Close navigation">
            <X className="h-4 w-4" />
          </Button>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "group relative hidden h-[31px] w-[31px] items-center justify-center rounded-[6px] text-muted transition-colors duration-200 hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] lg:inline-flex",
              !collapsed && "ml-auto",
            )}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            <span className="pointer-events-none absolute left-1/2 top-full z-50 mt-1 -translate-x-1/2 whitespace-nowrap rounded-[6px] border border-border bg-card px-2 py-1 text-[11px] font-medium text-foreground opacity-0 shadow-[var(--shadow-card)] transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
              {collapsed ? "Expand sidebar" : "Collapse sidebar"}
            </span>
          </button>
        )}
      </div>
      {!collapsed ? (
        <div className="px-0.5 pt-3">
          <SearchInput value={navQuery} onChange={onNavQuery} placeholder="Search navigation" />
        </div>
      ) : null}
      <nav className="sidebar-nav mt-3 min-h-0 flex-1 space-y-3 px-0.5 pb-2">
        <div className="space-y-1">
          {!collapsed ? <p className="px-2.5 pb-0.5 text-[11px] font-medium text-muted">General</p> : null}
          {filterItems(workspace).map((item) => (
            <NavLink key={item.href} {...item} />
          ))}
        </div>
        {data?.user?.role === "ADMIN" ? (
          <div className="space-y-1">
            {!collapsed ? <p className="px-2.5 pb-0.5 text-[11px] font-medium text-muted">Administration</p> : null}
            {filterItems(administration).map((item) => (
              <NavLink key={item.href} {...item} />
            ))}
          </div>
        ) : null}
        <div className="space-y-1">
          {!collapsed ? <p className="px-2.5 pb-0.5 text-[11px] font-medium text-muted">Preferences</p> : null}
          <NavLink href="/settings" label="Settings" icon={Settings} />
        </div>
      </nav>
      <div className={cn("shrink-0 border-t border-border pt-2", collapsed && "flex flex-col items-center")}>
        <button
          type="button"
          role="switch"
          aria-checked={dark}
          aria-label={dark ? "Dark Mode" : "Light Mode"}
          title={dark ? "Dark Mode" : "Light Mode"}
          onClick={() => setTheme(dark ? "light" : "dark")}
          className={cn(
            "mb-2 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left",
            collapsed ? "w-auto flex-col justify-center gap-1.5 px-1" : "justify-between",
          )}
        >
          <span className={cn("flex min-w-0 items-center gap-2", collapsed && "justify-center")}>
            {dark ? <Moon className="h-4 w-4 shrink-0 text-muted" /> : <Sun className="h-4 w-4 shrink-0 text-muted" />}
            {!collapsed ? <span className="truncate text-[13px] font-medium text-foreground">{dark ? "Dark Mode" : "Light Mode"}</span> : null}
          </span>
          <span
            aria-hidden="true"
            className={cn(
              "relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full bg-primary transition-colors",
              collapsed && "h-4 w-7",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform",
                collapsed ? "h-3 w-3" : "",
                dark ? (collapsed ? "translate-x-3.5" : "translate-x-[16px]") : "translate-x-0.5",
              )}
            />
          </span>
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-card px-2.5 py-2 text-left shadow-[var(--shadow-card)]",
                collapsed && "justify-center px-0",
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <Avatar name={data?.user?.name} />
                {!collapsed ? (
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold">{data?.user?.name}</span>
                    <span className="block truncate text-[10px] uppercase text-muted">{roleLabel(data?.user?.role)}</span>
                  </span>
                ) : null}
              </span>
              {!collapsed ? <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted" /> : null}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-44">
            <DropdownMenuItem onSelect={() => router.push("/profile")}>My profile</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push("/notifications")}>Notifications</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push("/settings")}>Settings</DropdownMenuItem>
            <DropdownMenuItem onSelect={onLogout}>Log out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  );
}

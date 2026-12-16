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
  ChevronsLeft,
  ChevronsRight,
  ChevronsUpDown,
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
        title={label}
        className={cn(
          "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-muted transition-colors hover:bg-card/60 hover:text-foreground",
          active && "border border-border/80 bg-card text-foreground shadow-[var(--shadow-card)]",
          collapsed && "justify-center px-0",
        )}
      >
        <Icon className={cn("h-[17px] w-[17px] shrink-0", active && "text-primary")} />
        {!collapsed ? <span>{label}</span> : null}
      </Link>
    );
  };

  return (
    <aside className={cn("flex h-screen flex-col bg-sidebar p-3", collapsed ? "w-16" : "w-[220px]")}>
      <div className={cn("flex items-center gap-2 px-2 pt-1", collapsed && "justify-center px-0")}>
        <Link href="/dashboard" className="flex items-center gap-2.5" onClick={onNavigate}>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-white shadow-[var(--shadow-card)]">PF</span>
          {!collapsed ? (
            <span className="flex flex-col">
              <span className="text-sm font-semibold leading-tight">ProjectFlow</span>
              <span className="text-[11px] leading-tight text-muted">Suro Bharati</span>
            </span>
          ) : null}
        </Link>
        {onClose ? (
          <Button type="button" variant="ghost" size="icon" className="ml-auto lg:hidden" onClick={onClose} aria-label="Close navigation">
            <X className="h-4 w-4" />
          </Button>
        ) : !collapsed ? (
          <Button type="button" variant="ghost" size="icon" className="ml-auto hidden lg:inline-flex" onClick={onToggle} aria-label="Collapse sidebar">
            <ChevronsLeft className="h-4 w-4" />
          </Button>
        ) : (
          <Button type="button" variant="ghost" size="icon" className="hidden lg:inline-flex" onClick={onToggle} aria-label="Expand sidebar">
            <ChevronsRight className="h-4 w-4" />
          </Button>
        )}
      </div>
      {!collapsed ? (
        <div className="px-1 pt-4">
          <SearchInput value={navQuery} onChange={onNavQuery} placeholder="Search navigation" />
        </div>
      ) : null}
      <nav className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto px-0.5 pb-3">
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
      <div className={cn("shrink-0 border-t border-border pt-3", collapsed && "flex flex-col items-center")}>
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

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
} from "lucide-react";
import { Link, usePathname, useRouter } from "@/lib/router";
import { useSession } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Avatar } from "@/components/ui/avatar-group";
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
  onLogout,
}: {
  collapsed: boolean;
  onToggle: () => void;
  navQuery: string;
  onNavQuery: (value: string) => void;
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { data } = useSession();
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
          "flex items-center gap-2 rounded-[6px] px-2 py-1.5 text-[13px] text-muted hover:bg-card hover:text-foreground",
          active && "bg-card font-medium text-foreground",
          collapsed && "justify-center px-0",
        )}
      >
        <Icon className="h-4 w-4 shrink-0" />
        {!collapsed ? <span>{label}</span> : null}
      </Link>
    );
  };

  return (
    <aside className={cn("flex h-screen flex-col border-r border-border bg-sidebar", collapsed ? "w-16" : "w-[232px]")}>
      <div className={cn("flex h-14 items-center gap-2 border-b border-border px-3", collapsed && "justify-center px-2")}>
        <Link href="/dashboard" className="flex items-center gap-2" onClick={onNavigate}>
          <span className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-primary text-[11px] font-semibold text-white">PF</span>
          {!collapsed ? (
            <span>
              <span className="block text-sm font-semibold leading-none">ProjectFlow</span>
              <span className="mt-1 block text-[11px] text-muted">Suro Bharati</span>
            </span>
          ) : null}
        </Link>
        {!collapsed ? (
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
        <div className="px-3 py-3">
          <SearchInput value={navQuery} onChange={onNavQuery} placeholder="Search navigation" />
        </div>
      ) : null}
      <nav className="flex-1 space-y-4 overflow-y-auto px-2 pb-3">
        <div className="space-y-0.5">
          {!collapsed ? <p className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wide text-muted">Workspace</p> : null}
          {filterItems(workspace).map((item) => (
            <NavLink key={item.href} {...item} />
          ))}
        </div>
        {data?.user?.role === "ADMIN" ? (
          <div className="space-y-0.5">
            {!collapsed ? <p className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wide text-muted">Administration</p> : null}
            {filterItems(administration).map((item) => (
              <NavLink key={item.href} {...item} />
            ))}
          </div>
        ) : null}
        <div className="space-y-0.5">
          {!collapsed ? <p className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wide text-muted">Preferences</p> : null}
          <NavLink href="/settings" label="Settings" icon={Settings} />
        </div>
      </nav>
      <div className={cn("border-t border-border p-2", collapsed && "flex flex-col items-center")}>
        <div className={cn("mb-2 flex", collapsed ? "justify-center" : "justify-start px-1")}>
          <ThemeToggle />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={cn("flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-left hover:bg-card", collapsed && "justify-center px-0")}>
              <Avatar name={data?.user?.name} />
              {!collapsed ? (
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium">{data?.user?.name}</span>
                  <span className="block truncate text-[11px] text-muted">{roleLabel(data?.user?.role)}</span>
                </span>
              ) : null}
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

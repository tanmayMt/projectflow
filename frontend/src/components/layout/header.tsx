import { useState } from "react";
import { Bell, Menu } from "lucide-react";
import { usePathname, useRouter } from "@/lib/router";
import { useSession } from "@/lib/auth";
import { useApi } from "@/hooks/use-api";
import { useApiMetaQuery, useApiQuery } from "@/hooks/use-api-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Avatar } from "@/components/ui/avatar-group";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { usePageActionsSlot } from "@/lib/page-actions";
import { roleLabel } from "@/lib/utils";
import { queryClient } from "@/lib/query-client";

type SearchResults = {
  projects: { id: string; name: string }[];
  tasks: { id: string; title: string }[];
  users: { id: string; name: string }[];
  documents: { id: string; name: string; projectId: string }[];
};

export function Header({ onMenu, onLogout }: { onMenu: () => void; onLogout: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data } = useSession();
  const { request } = useApi();
  const { actions } = usePageActionsSlot();
  const [query, setQuery] = useState("");
  const [notesOpen, setNotesOpen] = useState(false);
  const debouncedQuery = useDebouncedValue(query, 250);

  const notesQuery = useApiMetaQuery<{ id: string; title: string; message: string; href?: string }[]>(
    ["notifications", "header"],
    data?.accessToken ? "/api/notifications?pageSize=8" : null,
    { staleTime: 20_000 },
  );
  const searchQuery = useApiQuery<SearchResults>(
    ["search", debouncedQuery],
    debouncedQuery.trim().length >= 2 ? `/api/search?q=${encodeURIComponent(debouncedQuery.trim())}` : null,
    { staleTime: 15_000 },
  );

  const notes = notesQuery.data?.data ?? [];
  const unread = Number(notesQuery.data?.meta?.unreadCount ?? 0);
  const results = debouncedQuery.trim().length >= 2 ? searchQuery.data ?? null : null;

  function go(href: string) {
    router.push(href);
    setQuery("");
  }

  return (
    <header className="mb-2 flex h-12 items-center gap-2 px-1 sm:gap-3">
      <Button type="button" variant="outline" size="icon" className="bg-card lg:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu className="h-4 w-4" />
      </Button>
      <div className="hidden min-w-0 md:block">
        <p className="text-xs text-muted">Suro Bharati Workspace</p>
        <Breadcrumbs pathname={pathname} />
      </div>
      <div className="relative ml-auto w-full min-w-0 max-w-64">
        <SearchInput value={query} onChange={setQuery} placeholder="Search" />
        {results ? (
          <div className="absolute z-40 mt-1 max-h-80 w-full overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-[var(--shadow-card)]">
            {results.projects.map((item) => (
              <button key={item.id} className="block w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-secondary" onClick={() => go(`/projects/${item.id}`)}>
                Project · {item.name}
              </button>
            ))}
            {results.tasks.map((item) => (
              <button key={item.id} className="block w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-secondary" onClick={() => go(`/tasks?task=${item.id}`)}>
                Task · {item.title}
              </button>
            ))}
            {results.users.map((item) => (
              <button key={item.id} className="block w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-secondary" onClick={() => go(`/team/${item.id}`)}>
                Person · {item.name}
              </button>
            ))}
            {results.documents.map((item) => (
              <button key={item.id} className="block w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-secondary" onClick={() => go(`/documents?project=${item.projectId}`)}>
                Document · {item.name}
              </button>
            ))}
            {!results.projects.length && !results.tasks.length && !results.users.length && !results.documents.length ? (
              <p className="px-2 py-1.5 text-sm text-muted">No matches</p>
            ) : null}
          </div>
        ) : null}
      </div>
      {actions ? <div className="hidden items-center gap-2 md:flex">{actions}</div> : null}
      <ThemeToggle />
      <div className="relative">
        <Button type="button" variant="outline" size="icon" className="bg-card" onClick={() => setNotesOpen((value) => !value)} aria-label="Notifications">
          <Bell className="h-4 w-4 text-muted" />
          {unread > 0 ? <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" /> : null}
        </Button>
        {notesOpen ? (
          <div className="absolute right-0 z-40 mt-2 w-[min(20rem,calc(100vw-1.5rem))] rounded-xl border border-border bg-card p-2 shadow-[var(--shadow-card)]">
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="text-sm font-medium">Notifications</p>
              <button type="button" className="text-[12px] text-primary" onClick={() => go("/notifications")}>
                View all
              </button>
            </div>
            {notes.length === 0 ? <p className="px-2 py-4 text-sm text-muted">No notifications yet.</p> : null}
            {notes.map((note) => (
              <button
                key={note.id}
                className="block w-full rounded-lg px-2 py-2 text-left hover:bg-secondary"
                onClick={async () => {
                  await request(`/api/notifications/${note.id}/read`, { method: "POST" });
                  await queryClient.invalidateQueries({ queryKey: ["notifications"] });
                  setNotesOpen(false);
                  if (note.href) router.push(note.href);
                }}
              >
                <p className="text-sm font-medium">{note.title}</p>
                <p className="text-[12px] text-muted">{note.message}</p>
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="flex items-center gap-2" aria-label="Account menu">
            <Avatar name={data?.user?.name} />
            <span className="hidden min-w-0 sm:block">
              <span className="block truncate text-[13px] font-medium leading-none">{data?.user?.name}</span>
              <span className="mt-1 block truncate text-[11px] text-muted">{roleLabel(data?.user?.role)}</span>
            </span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => router.push("/profile")}>My profile</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => router.push("/settings")}>Settings</DropdownMenuItem>
          <DropdownMenuItem onSelect={onLogout}>Log out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}

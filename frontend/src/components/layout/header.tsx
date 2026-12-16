import { useEffect, useState } from "react";
import { Bell, Menu } from "lucide-react";
import { usePathname, useRouter } from "@/lib/router";
import { useSession } from "@/lib/auth";
import { useApi } from "@/hooks/use-api";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Avatar } from "@/components/ui/avatar-group";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { usePageActionsSlot } from "@/lib/page-actions";
import { roleLabel } from "@/lib/utils";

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
  const { request, requestWithMeta } = useApi();
  const { actions } = usePageActionsSlot();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [unread, setUnread] = useState(0);
  const [notes, setNotes] = useState<{ id: string; title: string; message: string; href?: string }[]>([]);
  const [notesOpen, setNotesOpen] = useState(false);

  useEffect(() => {
    if (!data?.accessToken) return;
    requestWithMeta<{ id: string; title: string; message: string; href?: string }[]>("/api/notifications?pageSize=8")
      .then((payload) => {
        setNotes(payload.data ?? []);
        setUnread(Number(payload.meta?.unreadCount ?? 0));
      })
      .catch(() => undefined);
  }, [data?.accessToken, pathname, requestWithMeta]);

  useEffect(() => {
    if (query.trim().length < 2 || !data?.accessToken) {
      setResults(null);
      return;
    }
    const handle = window.setTimeout(() => {
      request<SearchResults>(`/api/search?q=${encodeURIComponent(query)}`)
        .then(setResults)
        .catch(() => setResults(null));
    }, 250);
    return () => window.clearTimeout(handle);
  }, [query, data?.accessToken, request]);

  function go(href: string) {
    router.push(href);
    setQuery("");
    setResults(null);
  }

  return (
    <header className="sticky top-0 z-30 flex h-[60px] items-center gap-3 border-b border-border bg-background px-4">
      <Button type="button" variant="ghost" size="icon" className="lg:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu className="h-4 w-4" />
      </Button>
      <Breadcrumbs pathname={pathname} />
      <div className="relative ml-auto w-full max-w-sm">
        <SearchInput value={query} onChange={setQuery} placeholder="Search projects, tasks, people" />
        {results ? (
          <div className="absolute mt-1 w-full rounded-[6px] border border-border bg-card p-1 shadow-sm">
            {results.projects.map((item) => (
              <button key={item.id} className="block w-full rounded-[6px] px-2 py-1.5 text-left text-sm hover:bg-secondary" onClick={() => go(`/projects/${item.id}`)}>
                Project · {item.name}
              </button>
            ))}
            {results.tasks.map((item) => (
              <button key={item.id} className="block w-full rounded-[6px] px-2 py-1.5 text-left text-sm hover:bg-secondary" onClick={() => go(`/tasks?task=${item.id}`)}>
                Task · {item.title}
              </button>
            ))}
            {results.users.map((item) => (
              <button key={item.id} className="block w-full rounded-[6px] px-2 py-1.5 text-left text-sm hover:bg-secondary" onClick={() => go(`/team/${item.id}`)}>
                Person · {item.name}
              </button>
            ))}
            {results.documents.map((item) => (
              <button key={item.id} className="block w-full rounded-[6px] px-2 py-1.5 text-left text-sm hover:bg-secondary" onClick={() => go(`/documents?project=${item.projectId}`)}>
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
      <div className="relative">
        <Button type="button" variant="ghost" size="icon" onClick={() => setNotesOpen((value) => !value)} aria-label="Notifications">
          <Bell className="h-4 w-4" />
          {unread > 0 ? <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" /> : null}
        </Button>
        {notesOpen ? (
          <div className="absolute right-0 mt-2 w-80 rounded-lg border border-border bg-card p-2 shadow-sm">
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
                className="block w-full rounded-[6px] px-2 py-2 text-left hover:bg-secondary"
                onClick={async () => {
                  await request(`/api/notifications/${note.id}/read`, { method: "POST" });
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

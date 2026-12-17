import { useEffect, useRef, useState } from "react";
import { Bell, ChevronRight, ChevronsUpDown, Menu } from "lucide-react";
import { usePathname, useRouter } from "@/lib/router";
import { useSession } from "@/lib/auth";
import { useApi } from "@/hooks/use-api";
import { useApiMetaQuery, useApiQuery } from "@/hooks/use-api-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Breadcrumbs, currentPageLabel } from "@/components/ui/breadcrumbs";
import { Avatar } from "@/components/ui/avatar-group";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { usePageActionsSlot } from "@/lib/page-actions";
import { formatDateTime, roleLabel } from "@/lib/utils";
import { queryClient } from "@/lib/query-client";
import { notificationHref, type AppNotification } from "@/lib/notifications";
import { notificationAllowed, useNotificationPrefs } from "@/lib/notification-prefs";

type SearchResults = {
  projects: { id: string; name: string }[];
  tasks: { id: string; title: string }[];
  users: { id: string; name: string }[];
  documents: { id: string; name: string; projectId: string }[];
};

function shortcutLabel() {
  if (typeof navigator === "undefined") return "Ctrl K";
  return /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl K";
}

function ResultGroup({
  title,
  items,
}: {
  title: string;
  items: { key: string; label: string; onSelect: () => void }[];
}) {
  if (!items.length) return null;
  return (
    <div className="py-1">
      <p className="px-2 pb-1 text-[11px] font-medium text-muted">{title}</p>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          className="block w-full rounded-lg px-2 py-1.5 text-left text-sm text-foreground hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none"
          onClick={item.onSelect}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function Header({ onMenu, onLogout }: { onMenu: () => void; onLogout: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data } = useSession();
  const { request } = useApi();
  const { actions } = usePageActionsSlot();
  const searchRef = useRef<HTMLInputElement>(null);
  const notesRef = useRef<HTMLDivElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [notesOpen, setNotesOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const debouncedQuery = useDebouncedValue(query, 250);

  const notesQuery = useApiMetaQuery<AppNotification[]>(
    ["notifications", "header"],
    data?.accessToken ? "/api/notifications?pageSize=20" : null,
    { staleTime: 5_000, refetchInterval: 15_000, refetchOnWindowFocus: true },
  );
  const searchQuery = useApiQuery<SearchResults>(
    ["search", debouncedQuery],
    debouncedQuery.trim().length >= 2 ? `/api/search?q=${encodeURIComponent(debouncedQuery.trim())}` : null,
    { staleTime: 15_000 },
  );

  const prefs = useNotificationPrefs(data?.user?.id);
  const allNotes = notesQuery.data?.data ?? [];
  const notes = allNotes.filter((note) => notificationAllowed(note.type, prefs));
  const unread =
    allNotes.length === notes.length
      ? Number(notesQuery.data?.meta?.unreadCount ?? 0)
      : notes.filter((note) => !note.read).length;
  const results = debouncedQuery.trim().length >= 2 ? searchQuery.data ?? null : null;
  const showResults = searchOpen && Boolean(results);

  function go(href: string) {
    router.push(href);
    setQuery("");
    setSearchOpen(false);
    setNotesOpen(false);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
        setSearchOpen(true);
      }
      if (event.key === "Escape") {
        setNotesOpen(false);
        setSearchOpen(false);
        searchRef.current?.blur();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      const target = event.target as Node;
      if (notesOpen && !notesRef.current?.contains(target)) setNotesOpen(false);
      if (searchOpen && !searchBoxRef.current?.contains(target)) setSearchOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [notesOpen, searchOpen]);

  return (
    <header className="app-header mb-3 flex h-12 shrink-0 items-center gap-3 px-1 max-md:h-14">
      <Button type="button" variant="outline" size="icon" className="h-8 w-8 shrink-0 bg-card lg:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu className="h-4 w-4" />
      </Button>

      <div className="min-w-0 md:hidden">
        <p className="truncate text-sm font-medium text-foreground">{currentPageLabel(pathname)}</p>
      </div>

      <div className="hidden min-w-0 items-center gap-1.5 md:flex">
        <span className="shrink-0 text-xs text-muted">Suro Bharati Workspace</span>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden />
        <Breadcrumbs pathname={pathname} />
      </div>

      <div className="ml-auto flex min-w-0 items-center gap-2">
        <div ref={searchBoxRef} className="relative w-[min(100%,16.5rem)] min-w-0">
          <SearchInput
            ref={searchRef}
            value={query}
            onChange={(value) => {
              setQuery(value);
              setSearchOpen(true);
            }}
            onFocus={() => setSearchOpen(true)}
            placeholder="Search"
            inputClassName="h-8 rounded-lg bg-card text-xs"
            endAdornment={
              <kbd className="hidden rounded border border-border bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted sm:inline">
                {shortcutLabel()}
              </kbd>
            }
          />
          {showResults && results ? (
            <div className="absolute right-0 z-40 mt-1.5 max-h-80 w-[min(20rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-[var(--shadow-card)]">
              <ResultGroup
                title="Projects"
                items={results.projects.map((item) => ({
                  key: item.id,
                  label: item.name,
                  onSelect: () => go(`/projects/${item.id}`),
                }))}
              />
              <ResultGroup
                title="Tasks"
                items={results.tasks.map((item) => ({
                  key: item.id,
                  label: item.title,
                  onSelect: () => go(`/tasks?task=${item.id}`),
                }))}
              />
              <ResultGroup
                title="People"
                items={results.users.map((item) => ({
                  key: item.id,
                  label: item.name,
                  onSelect: () => go(`/team/${item.id}`),
                }))}
              />
              <ResultGroup
                title="Documents"
                items={results.documents.map((item) => ({
                  key: item.id,
                  label: item.name,
                  onSelect: () => go(`/documents?project=${item.projectId}`),
                }))}
              />
              {!results.projects.length && !results.tasks.length && !results.users.length && !results.documents.length ? (
                <p className="px-2 py-3 text-sm text-muted">No matches for “{query.trim()}”</p>
              ) : null}
            </div>
          ) : null}
        </div>

        {actions ? <div className="hidden shrink-0 items-center md:flex">{actions}</div> : null}

        <div className="flex shrink-0 items-center gap-1">
          <ThemeToggle />
          <div className="relative" ref={notesRef}>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="relative h-8 w-8 bg-card"
              onClick={() => {
                const next = !notesOpen;
                setNotesOpen(next);
                setSearchOpen(false);
                if (next) void notesQuery.refetch();
              }}
              aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
              aria-expanded={notesOpen}
            >
              <Bell className="h-4 w-4 text-muted" />
              {unread > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-white">
                  {unread > 99 ? "99+" : unread}
                </span>
              ) : null}
            </Button>
            {notesOpen ? (
              <div className="absolute right-0 z-40 mt-1.5 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)] max-md:fixed max-md:inset-x-3 max-md:top-14 max-md:mt-0 max-md:w-auto">
                <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
                  <p className="text-sm font-medium text-foreground">Notifications</p>
                  <div className="flex items-center gap-3">
                    {unread > 0 ? (
                      <button
                        type="button"
                        className="text-[12px] font-medium text-primary hover:underline"
                        onClick={async () => {
                          await request("/api/notifications/read-all", { method: "POST" });
                          await queryClient.invalidateQueries({ queryKey: ["notifications"] });
                        }}
                      >
                        Mark all read
                      </button>
                    ) : null}
                    <button type="button" className="text-[12px] font-medium text-primary hover:underline" onClick={() => go("/notifications")}>
                      View all
                    </button>
                  </div>
                </div>
                <div className="max-h-[min(24rem,calc(100vh-6rem))] overflow-y-auto p-1">
                  {notes.length === 0 ? <p className="px-2 py-4 text-sm text-muted">No notifications yet.</p> : null}
                  {notes.map((note) => (
                    <div
                      key={note.id}
                      className={`flex items-start gap-2 rounded-lg px-2 py-2 ${note.read ? "" : "bg-secondary/70"}`}
                    >
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-left"
                        onClick={async () => {
                          if (!note.read) {
                            await request(`/api/notifications/${note.id}/read`, { method: "POST" });
                            await queryClient.invalidateQueries({ queryKey: ["notifications"] });
                          }
                          setNotesOpen(false);
                          router.push(notificationHref(note));
                        }}
                      >
                        <span className="flex items-start justify-between gap-2">
                          <span className="text-sm font-medium text-foreground">{note.title}</span>
                          <span className={`mt-0.5 shrink-0 text-[10px] font-medium uppercase tracking-wide ${note.read ? "text-muted" : "text-primary"}`}>
                            {note.read ? "Read" : "Unread"}
                          </span>
                        </span>
                        <span className="mt-0.5 block text-[12px] text-muted">{note.message}</span>
                        <span className="mt-1 block text-[11px] text-muted">{formatDateTime(note.createdAt)}</span>
                      </button>
                      {!note.read ? (
                        <button
                          type="button"
                          className="shrink-0 pt-0.5 text-[11px] font-medium text-primary hover:underline"
                          onClick={async () => {
                            await request(`/api/notifications/${note.id}/read`, { method: "POST" });
                            await queryClient.invalidateQueries({ queryKey: ["notifications"] });
                          }}
                        >
                          Mark read
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <span className="hidden h-6 w-px bg-border sm:block" aria-hidden />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex h-8 shrink-0 items-center gap-2 rounded-lg px-1.5 text-left transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              aria-label="Account menu"
            >
              <Avatar name={data?.user?.name} />
              <span className="hidden min-w-0 sm:block">
                <span className="block max-w-28 truncate text-[13px] font-medium leading-none">{data?.user?.name}</span>
                <span className="mt-1 block truncate text-[11px] leading-none text-muted">{roleLabel(data?.user?.role)}</span>
              </span>
              <ChevronsUpDown className="hidden h-3.5 w-3.5 text-muted sm:block" aria-hidden />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => router.push("/profile")}>My profile</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push("/settings")}>Settings</DropdownMenuItem>
            <DropdownMenuItem onSelect={onLogout}>Log out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueries } from "@tanstack/react-query";
import { AtSign, Link2, Paperclip, Pin, Plus, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/page-header";
import { PromptDialog } from "@/components/ui/prompt-dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SearchInput } from "@/components/ui/search-input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar } from "@/components/ui/avatar-group";
import { LazyTaskDrawer } from "@/components/tasks/lazy-task-drawer";
import { useApi } from "@/hooks/use-api";
import { useApiQuery } from "@/hooks/use-api-query";
import { API_URL } from "@/lib/api";
import { usePageActions } from "@/lib/page-actions";
import { queryClient } from "@/lib/query-client";
import { useSearchParams } from "@/lib/router";
import { cn, roleLabel, statusLabel } from "@/lib/utils";

type DiscussionAuthor = { id: string; name: string; email?: string; image?: string | null };
type DiscussionMessage = {
  id: string;
  content: string;
  createdAt: string;
  edited?: boolean;
  attachment?: string | null;
  mentions?: string[];
  author: DiscussionAuthor;
  replies?: DiscussionMessage[];
};
type DiscussionPayload = { messages: DiscussionMessage[]; unread: number; lastReadAt: string | null };
type ProjectMember = { user: { id: string; name: string; email?: string; role?: string; designation?: string | null } };
type ProjectOption = {
  id: string;
  name: string;
  status?: string;
  members?: ProjectMember[];
};
type TaskOption = { id: string; taskCode: string; title: string; status: string };

const PIN_KEY = "projectflow.discussion-pins";
const avatarTones = [
  "bg-[#FFF7ED] text-[#9A3412] dark:bg-[#3A2418] dark:text-[#FDBA74]",
  "bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#1C2A44] dark:text-[#93C5FD]",
  "bg-[#EEF2FF] text-[#3730A3] dark:bg-[#27254A] dark:text-[#C7D2FE]",
  "bg-[#ECFDF5] text-[#065F46] dark:bg-[#163024] dark:text-[#86EFAC]",
];

function toneFor(name?: string) {
  const source = name ?? "";
  let hash = 0;
  for (const char of source) hash = (hash + char.charCodeAt(0)) % avatarTones.length;
  return avatarTones[hash];
}

function readPins() {
  try {
    const raw = localStorage.getItem(PIN_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function messageTime(value: string) {
  return new Date(value).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function channelStamp(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return messageTime(value);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function dayLabel(value: string) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const stamp = date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  if (date.toDateString() === today.toDateString()) return `Today · ${stamp}`;
  if (date.toDateString() === yesterday.toDateString()) return `Yesterday · ${stamp}`;
  return stamp;
}

function latestActivity(messages: DiscussionMessage[]) {
  let latest: DiscussionMessage | null = null;
  for (const message of messages) {
    if (!latest || new Date(message.createdAt) > new Date(latest.createdAt)) latest = message;
    for (const reply of message.replies ?? []) {
      if (!latest || new Date(reply.createdAt) > new Date(latest.createdAt)) latest = reply;
    }
  }
  return latest;
}

function messageCount(messages: DiscussionMessage[]) {
  return messages.reduce((total, message) => total + 1 + (message.replies?.length ?? 0), 0);
}

function mentionsUser(message: DiscussionMessage, userId?: string, userName?: string): boolean {
  if (userId && message.mentions?.includes(userId)) return true;
  if (userName && message.content.toLowerCase().includes(`@${userName.toLowerCase()}`)) return true;
  return (message.replies ?? []).some((reply) => mentionsUser(reply, userId, userName));
}

function matchesSearch(message: DiscussionMessage, query: string) {
  if (!query) return true;
  const haystack = [message.content, message.author.name, ...(message.replies ?? []).flatMap((reply) => [reply.content, reply.author.name])]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

function attachmentLabel(storageKey: string) {
  const name = storageKey.split("/").pop() ?? "Attachment";
  const ext = name.includes(".") ? name.slice(name.lastIndexOf(".")) : "";
  return ext ? `Attachment${ext}` : "Attachment";
}

function renderRichText(content: string, names: string[], tasks: TaskOption[], onOpenTask: (id: string) => void): ReactNode {
  const mentionNames = [...names].sort((a, b) => b.length - a.length).map(escapeRegExp);
  const mentionPattern = mentionNames.length ? `@(?:${mentionNames.join("|")})` : "";
  const taskPattern = tasks.length ? tasks.map((task) => escapeRegExp(task.taskCode)).join("|") : "";
  const pattern = [mentionPattern, taskPattern].filter(Boolean).join("|");
  if (!pattern) return content;
  const regex = new RegExp(`(${pattern})`, "gi");
  const parts = content.split(regex);
  return parts.map((part, index) => {
    const task = tasks.find((item) => item.taskCode.toLowerCase() === part.toLowerCase());
    if (task) {
      return (
        <button key={`${part}-${index}`} type="button" className="font-semibold text-primary hover:underline" onClick={() => onOpenTask(task.id)}>
          {part}
        </button>
      );
    }
    if (part.startsWith("@") && names.some((name) => part.slice(1).toLowerCase() === name.toLowerCase())) {
      return (
        <span key={`${part}-${index}`} className="rounded bg-primary-soft px-1.5 py-0.5 font-medium text-primary">
          {part}
        </span>
      );
    }
    return <span key={`${part}-${index}`}>{part}</span>;
  });
}

function CommunicationPageInner() {
  const search = useSearchParams();
  const { request, user, token } = useApi();
  const [projectId, setProjectId] = useState(search.get("project") ?? "");
  const [content, setContent] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [filter, setFilter] = useState<"all" | "mentions" | "pinned">("all");
  const [query, setQuery] = useState("");
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => (typeof window === "undefined" ? [] : readPins()));
  const [mentionOpen, setMentionOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const projectsQuery = useApiQuery<ProjectOption[]>(["projects", "options"], "/api/projects?pageSize=50", { staleTime: 60_000 });
  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);
  const channelQueries = useQueries({
    queries: projects.map((project) => ({
      queryKey: ["discussions", project.id],
      enabled: Boolean(token),
      refetchInterval: 20_000,
      staleTime: 10_000,
      queryFn: () => request<DiscussionPayload>(`/api/discussions/project/${project.id}`),
    })),
  });
  const tasksQuery = useApiQuery<TaskOption[]>(
    ["tasks", "communication", projectId],
    projectId ? `/api/tasks?projectId=${projectId}&pageSize=100` : null,
    { staleTime: 30_000 },
  );

  const activeIndex = projects.findIndex((project) => project.id === projectId);
  const activeProject = activeIndex >= 0 ? projects[activeIndex] : undefined;
  const activeQuery = activeIndex >= 0 ? channelQueries[activeIndex] : undefined;
  const messages = activeQuery?.data?.messages ?? [];
  const tasks = tasksQuery.data ?? [];
  const members = activeProject?.members?.map((member) => member.user) ?? [];
  const memberNames = members.map((member) => member.name);
  const replyTarget = messages.find((message) => message.id === replyTo);

  useEffect(() => {
    if (!projectId && projects[0]) setProjectId(projects[0].id);
  }, [projectId, projects]);

  useEffect(() => {
    const requested = search.get("project");
    if (requested) setProjectId(requested);
  }, [search]);

  useEffect(() => {
    if (!projectId) return;
    request(`/api/discussions/project/${projectId}/read`, { method: "POST" })
      .then(() => queryClient.invalidateQueries({ queryKey: ["discussions", projectId] }))
      .catch(() => undefined);
  }, [projectId, request]);

  function focusComposer() {
    setReplyTo(null);
    composerRef.current?.focus();
  }

  usePageActions(
    <Button size="sm" onClick={focusComposer}>
      <Plus className="h-3.5 w-3.5" />
      New Discussion
    </Button>,
    [],
  );

  function selectProject(id: string) {
    setProjectId(id);
    setReplyTo(null);
    setFilter("all");
    setQuery("");
    setMentionOpen(false);
    setTaskOpen(false);
  }

  function insertText(value: string) {
    setContent((current) => `${current ? `${current.trimEnd()} ` : ""}${value} `);
    setMentionOpen(false);
    setTaskOpen(false);
    composerRef.current?.focus();
  }

  function togglePin(id: string) {
    setPinnedIds((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      localStorage.setItem(PIN_KEY, JSON.stringify(next));
      return next;
    });
  }

  async function load() {
    if (!projectId) return;
    await queryClient.invalidateQueries({ queryKey: ["discussions", projectId] });
  }

  async function send() {
    if (!content.trim() || !projectId || sending) return;
    setSending(true);
    try {
      const created = await request<DiscussionMessage>("/api/discussions", {
        method: "POST",
        body: JSON.stringify({ projectId, content, parentId: replyTo ?? undefined }),
      });
      if (pendingFile && created?.id && !replyTo) {
        const form = new FormData();
        form.append("file", pendingFile);
        await request(`/api/discussions/${created.id}/attachment`, { method: "POST", body: form });
      }
      setContent("");
      setReplyTo(null);
      setPendingFile(null);
      if (fileRef.current) fileRef.current.value = "";
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send message");
    } finally {
      setSending(false);
    }
  }

  async function openAttachment(id: string) {
    const data = await request<{ url: string }>(`/api/discussions/${id}/attachment-url`);
    window.open(data.url.startsWith("http") ? data.url : `${API_URL}${data.url}`, "_blank");
  }

  const visibleMessages = messages.filter((message) => {
    if (!matchesSearch(message, query.trim().toLowerCase())) return false;
    if (filter === "mentions") return mentionsUser(message, user?.id, user?.name);
    if (filter === "pinned") return pinnedIds.includes(message.id);
    return true;
  });
  const pinnedInChannel = messages.filter((message) => pinnedIds.includes(message.id));
  const latestPinned = pinnedInChannel[pinnedInChannel.length - 1];
  const activity = latestActivity(messages);
  const grouped = visibleMessages.reduce<{ label: string; items: DiscussionMessage[] }[]>((groups, message) => {
    const label = dayLabel(message.createdAt);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(message);
    else groups.push({ label, items: [message] });
    return groups;
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Communication"
        description="Project discussions, threaded replies, and teammate mentions across Suro Bharati."
        actions={
          <>
            <div className="inline-flex items-center rounded-lg border border-border bg-secondary p-0.5" role="tablist" aria-label="Message filter">
              {(
                [
                  ["all", "All Messages"],
                  ["mentions", "Mentions (@me)"],
                  ["pinned", `Pinned (${pinnedInChannel.length})`],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={filter === value}
                  onClick={() => setFilter(value)}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap",
                    filter === value ? "bg-card text-foreground shadow-[var(--shadow-card)]" : "text-muted hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <Button size="sm" className="md:hidden" onClick={focusComposer}>
              <Plus className="h-3.5 w-3.5" />
              New Discussion
            </Button>
          </>
        }
      />

      <SearchInput value={query} onChange={setQuery} placeholder="Search discussions, @mentions..." className="max-w-sm" />

      <div className="lg:hidden">
        <label htmlFor="mobile-channel-select" className="sr-only">
          Select project channel
        </label>
        <NativeSelect id="mobile-channel-select" value={projectId} onChange={(event) => selectProject(event.target.value)} aria-label="Project channel">
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </NativeSelect>
      </div>

      {projectsQuery.isError ? <p className="text-sm text-danger">Projects could not be loaded.</p> : null}
      {activeQuery?.isError ? <p className="text-sm text-danger">Discussion could not be loaded.</p> : null}

      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[276px_minmax(0,1fr)]">
        <aside aria-label="Project Channels" className="hidden flex-col justify-between gap-4 rounded-xl border border-border bg-secondary/60 p-3.5 lg:flex">
          <div className="flex flex-col gap-4">
            <div>
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">Project Channels</span>
                <span className="text-[11px] font-medium tabular-nums text-muted">{projects.length} active</span>
              </div>
              <div className="flex flex-col gap-1.5">
                {projects.map((project, index) => {
                  const payload = channelQueries[index]?.data;
                  const latest = latestActivity(payload?.messages ?? []);
                  const selected = project.id === projectId;
                  const mentioned = (payload?.messages ?? []).some((message) => mentionsUser(message, user?.id, user?.name));
                  return (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => selectProject(project.id)}
                      className={cn(
                        "w-full rounded-xl border p-2.5 text-left transition-colors",
                        selected ? "comm-channel-active bg-card shadow-[var(--shadow-card)]" : "border-transparent hover:bg-card/80",
                      )}
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className={cn("text-xs leading-snug text-foreground", selected ? "font-semibold" : "font-medium")}>{project.name}</span>
                        {payload?.unread ? (
                          <span className="shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">{payload.unread}</span>
                        ) : mentioned ? (
                          <span className="shrink-0 rounded-full bg-primary-soft px-1.5 py-0.5 text-[10px] font-semibold text-primary">@me</span>
                        ) : (
                          <span className="shrink-0 text-[11px] tabular-nums text-muted">{channelStamp(latest?.createdAt)}</span>
                        )}
                      </span>
                      <span className="mt-1 block truncate text-[11px] text-muted">
                        {latest ? `${latest.author.name.split(" ")[0]}: ${latest.content}` : "No messages yet"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-border pt-3">
              <span className="mb-2 block px-1 text-[11px] font-semibold uppercase tracking-wider text-muted">Project members</span>
              <div className="flex flex-col gap-1.5">
                {members.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    className="flex items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-card"
                    onClick={() => insertText(`@${member.name}`)}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Avatar name={member.name} className={cn("h-6 w-6", toneFor(member.name))} />
                      <span className="truncate text-xs font-medium text-foreground">{member.name}</span>
                    </span>
                  </button>
                ))}
                {!members.length ? <p className="px-2 text-[11px] text-muted">No members on this project.</p> : null}
              </div>
            </div>
          </div>
          <p className="px-1 text-[11px] text-muted">Click any teammate to @mention in your reply.</p>
        </aside>

        <section aria-label="Active Project Discussion" className="flex min-h-[560px] flex-col overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex flex-col gap-2.5 border-b border-border bg-secondary/40 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-foreground">{activeProject?.name ?? "Select a project"}</h2>
                {activeProject?.status ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-medium text-[#15803D] dark:bg-[#163024] dark:text-[#86EFAC]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--success-dot)]" />
                    {statusLabel[activeProject.status] ?? activeProject.status}
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 text-xs text-muted">
                {members.length} project {members.length === 1 ? "member" : "members"} · {messageCount(messages)} {messageCount(messages) === 1 ? "message" : "messages"}
                {activity ? ` · Last activity ${channelStamp(activity.createdAt)}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex -space-x-2">
                {members.slice(0, 4).map((member) => (
                  <Avatar key={member.id} name={member.name} className={cn("border-2 border-card", toneFor(member.name))} />
                ))}
              </div>
              {members.length > 4 ? <span className="text-xs font-medium text-muted">+{members.length - 4}</span> : null}
            </div>
          </div>

          {latestPinned ? (
            <div className="comm-pinned mx-4 mt-4 flex items-start justify-between gap-3 rounded-xl border bg-primary-soft/70 px-3.5 py-2.5">
              <div className="flex min-w-0 items-start gap-2.5">
                <Pin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <p className="text-xs leading-relaxed text-foreground">
                  <span className="font-semibold">Pinned by {latestPinned.author.name}:</span> {latestPinned.content}
                </p>
              </div>
              <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-primary">{channelStamp(latestPinned.createdAt)}</span>
            </div>
          ) : null}

          <div className="flex flex-1 flex-col gap-4 p-4">
            {activeQuery?.isLoading && !activeQuery.data ? <p className="text-sm text-muted">Loading discussion…</p> : null}
            {!activeQuery?.isLoading && visibleMessages.length === 0 ? (
              <p className="text-sm text-muted">{messages.length ? "No messages match this filter." : "No discussion yet. Start the conversation."}</p>
            ) : null}
            {grouped.map((group) => (
              <div key={group.label} className="flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-border" />
                  <span className="text-[11px] font-medium text-muted">{group.label}</span>
                  <div className="h-px flex-1 bg-border" />
                </div>
                {group.items.map((item) => {
                  const authorMember = members.find((member) => member.id === item.author.id);
                  const linkedTasks = tasks.filter((task) => item.content.toLowerCase().includes(task.taskCode.toLowerCase()));
                  return (
                    <article key={item.id} className="flex items-start gap-3">
                      <Avatar name={item.author.name} className={cn("h-8 w-8 text-xs", toneFor(item.author.name))} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-xs font-semibold text-foreground">{item.author.name}</span>
                          {authorMember?.designation || authorMember?.role ? (
                            <span className="text-[11px] text-muted">{authorMember.designation || roleLabel(authorMember.role)}</span>
                          ) : null}
                          <span className="text-[11px] tabular-nums text-muted">
                            {messageTime(item.createdAt)}
                            {item.edited ? " · edited" : ""}
                          </span>
                          {pinnedIds.includes(item.id) ? <Pin className="h-3 w-3 text-primary" aria-label="Pinned" /> : null}
                        </div>
                        <p className="mt-1 text-[13px] leading-relaxed text-foreground">{renderRichText(item.content, memberNames, tasks, setTaskId)}</p>
                        {item.attachment ? (
                          <button
                            type="button"
                            className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-2.5 py-1 text-xs font-medium text-foreground"
                            onClick={() => void openAttachment(item.id)}
                          >
                            <Paperclip className="h-3.5 w-3.5 text-primary" />
                            {attachmentLabel(item.attachment)}
                          </button>
                        ) : null}
                        {linkedTasks.map((task) => (
                          <button
                            key={task.id}
                            type="button"
                            className="mt-2 mr-2 inline-flex items-center gap-2 rounded-lg border border-border bg-secondary px-2.5 py-1.5 text-xs hover:bg-card"
                            onClick={() => setTaskId(task.id)}
                          >
                            <span className="font-semibold tabular-nums text-foreground">{task.taskCode}</span>
                            <span className="text-muted">{task.title}</span>
                            <span className="rounded bg-card px-1.5 py-0.5 text-[10px] font-medium text-muted">{statusLabel[task.status] ?? task.status}</span>
                          </button>
                        ))}
                        {(item.replies ?? []).map((reply) => {
                          const replyMember = members.find((member) => member.id === reply.author.id);
                          return (
                            <div key={reply.id} className="mt-2.5 flex items-start gap-2.5 border-l-2 border-border pl-3">
                              <Avatar name={reply.author.name} className={cn("mt-0.5 h-6 w-6", toneFor(reply.author.name))} />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-baseline gap-2">
                                  <span className="text-xs font-semibold text-foreground">{reply.author.name}</span>
                                  {replyMember?.role ? <span className="text-[10px] font-semibold uppercase text-primary">{roleLabel(replyMember.role)}</span> : null}
                                  <span className="text-[11px] tabular-nums text-muted">
                                    {messageTime(reply.createdAt)}
                                    {reply.edited ? " · edited" : ""}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-xs leading-relaxed text-muted">{renderRichText(reply.content, memberNames, tasks, setTaskId)}</p>
                              </div>
                            </div>
                          );
                        })}
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Button size="sm" variant="ghost" onClick={() => { setReplyTo(item.id); composerRef.current?.focus(); }}>
                            Reply
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => togglePin(item.id)}>
                            {pinnedIds.includes(item.id) ? "Unpin" : "Pin"}
                          </Button>
                          {item.author.id === user?.id ? (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setEditId(item.id);
                                  setEditValue(item.content);
                                }}
                              >
                                Edit
                              </Button>
                              <label className="inline-flex cursor-pointer items-center text-[13px]">
                                <span className="rounded-lg px-2 py-1 hover:bg-secondary">Attach</span>
                                <input
                                  type="file"
                                  className="hidden"
                                  onChange={async (event) => {
                                    const file = event.target.files?.[0];
                                    if (!file) return;
                                    const form = new FormData();
                                    form.append("file", file);
                                    await request(`/api/discussions/${item.id}/attachment`, { method: "POST", body: form });
                                    toast.success("Attachment added");
                                    await load();
                                  }}
                                />
                              </label>
                              <Button size="sm" variant="ghost" onClick={() => setDeleteId(item.id)}>
                                Delete
                              </Button>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="relative border-t border-border bg-secondary/40 p-3.5">
            {mentionOpen ? (
              <div className="absolute bottom-full left-4 z-20 mb-2 w-64 rounded-xl border border-border bg-card p-1.5 shadow-[var(--shadow-card)]">
                <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Mention teammate</p>
                {members.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-foreground hover:bg-secondary"
                    onClick={() => insertText(`@${member.name}`)}
                  >
                    <Avatar name={member.name} className={cn("h-5 w-5", toneFor(member.name))} />
                    <span className="font-medium">{member.name}</span>
                    <span className="ml-auto text-[11px] text-muted">{member.designation || roleLabel(member.role)}</span>
                  </button>
                ))}
              </div>
            ) : null}
            {taskOpen ? (
              <div className="absolute bottom-full left-4 z-20 mb-2 max-h-56 w-72 overflow-y-auto rounded-xl border border-border bg-card p-1.5 shadow-[var(--shadow-card)]">
                <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Link task</p>
                {tasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-foreground hover:bg-secondary"
                    onClick={() => insertText(task.taskCode)}
                  >
                    <span className="font-semibold tabular-nums">{task.taskCode}</span>
                    <span className="truncate text-muted">{task.title}</span>
                  </button>
                ))}
                {!tasks.length ? <p className="px-2 py-1.5 text-xs text-muted">No tasks in this project.</p> : null}
              </div>
            ) : null}

            {replyTarget ? (
              <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted">
                <span>Replying to {replyTarget.author.name}</span>
                <button type="button" className="font-medium text-foreground" onClick={() => setReplyTo(null)}>
                  Cancel
                </button>
              </div>
            ) : null}
            {pendingFile ? (
              <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted">
                <span className="truncate">Attached {pendingFile.name}</span>
                <button
                  type="button"
                  className="font-medium text-foreground"
                  onClick={() => {
                    setPendingFile(null);
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                >
                  Remove
                </button>
              </div>
            ) : null}

            <form
              className="comm-composer rounded-xl border border-border bg-card"
              onSubmit={(event) => {
                event.preventDefault();
                void send();
              }}
            >
              <label htmlFor="message-input" className="sr-only">
                Write a message
              </label>
              <Textarea
                id="message-input"
                ref={composerRef}
                rows={2}
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder={
                  replyTarget
                    ? `Reply to ${replyTarget.author.name}`
                    : `Write a message in ${activeProject?.name ?? "this project"}... Use @ to mention teammates`
                }
                className="min-h-[64px] resize-none border-0 bg-transparent px-3.5 pt-3 pb-1 text-xs shadow-none focus:ring-0"
              />
              <div className="flex items-center justify-between gap-2 px-3 pt-1 pb-2.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted hover:bg-secondary hover:text-foreground"
                    onClick={() => {
                      setTaskOpen(false);
                      setMentionOpen((open) => !open);
                    }}
                  >
                    <AtSign className="h-4 w-4" />
                    <span className="hidden sm:inline">Mention</span>
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted hover:bg-secondary hover:text-foreground"
                    onClick={() => fileRef.current?.click()}
                    disabled={Boolean(replyTo)}
                  >
                    <Paperclip className="h-4 w-4" />
                    <span className="hidden sm:inline">Attach</span>
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    className="hidden"
                    onChange={(event) => setPendingFile(event.target.files?.[0] ?? null)}
                  />
                  <button
                    type="button"
                    className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted hover:bg-secondary hover:text-foreground"
                    onClick={() => {
                      setMentionOpen(false);
                      setTaskOpen((open) => !open);
                    }}
                  >
                    <Link2 className="h-4 w-4" />
                    <span className="hidden sm:inline">Task</span>
                  </button>
                </div>
                <Button type="submit" size="sm" disabled={sending || !content.trim()}>
                  {sending ? "Sending..." : "Send Message"}
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </div>
            </form>
          </div>
        </section>
      </div>

      <PromptDialog
        open={Boolean(editId)}
        onOpenChange={(open) => {
          if (!open) setEditId(null);
        }}
        title="Edit message"
        label="Message"
        defaultValue={editValue}
        multiline
        onSubmit={async (value) => {
          if (!editId) return;
          await request(`/api/discussions/${editId}`, { method: "PATCH", body: JSON.stringify({ content: value }) });
          await load();
        }}
      />
      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
        title="Delete this message?"
        description="The discussion message will be removed."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleteId) return;
          await request(`/api/discussions/${deleteId}`, { method: "DELETE" });
          setDeleteId(null);
          await load();
        }}
      />
      <LazyTaskDrawer taskId={taskId} onClose={() => setTaskId(null)} />
    </div>
  );
}

export default function CommunicationPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading communication...</p>}>
      <CommunicationPageInner />
    </Suspense>
  );
}

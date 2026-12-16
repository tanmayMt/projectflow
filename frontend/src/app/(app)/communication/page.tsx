import { useSearchParams } from "@/lib/router";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useApiQuery } from "@/hooks/use-api-query";
import { queryClient } from "@/lib/query-client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/page-header";
import { PromptDialog } from "@/components/ui/prompt-dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Avatar } from "@/components/ui/avatar-group";
import { useApi } from "@/hooks/use-api";
import { API_URL } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";

function CommunicationPageInner() {
  const search = useSearchParams();
  const { request, user } = useApi();
  const [projectId, setProjectId] = useState(search.get("project") ?? "");
  const [content, setContent] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const projectsQuery = useApiQuery<any[]>(["projects", "options"], "/api/projects?pageSize=50", { staleTime: 60_000 });
  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);
  const discussionsQuery = useApiQuery<any>(
    ["discussions", projectId],
    projectId ? `/api/discussions/project/${projectId}` : null,
    { refetchInterval: 20_000 },
  );
  const messages: any[] = discussionsQuery.data?.messages ?? [];
  const unread = discussionsQuery.data?.unread ?? 0;

  useEffect(() => {
    if (!projectId && projects[0]) setProjectId(projects[0].id);
  }, [projectId, projects]);

  useEffect(() => {
    if (!projectId) return;
    request(`/api/discussions/project/${projectId}/read`, { method: "POST" }).catch(() => undefined);
  }, [projectId, request]);

  async function load() {
    await queryClient.invalidateQueries({ queryKey: ["discussions", projectId] });
  }

  async function send() {
    if (!content.trim() || !projectId || sending) return;
    setSending(true);
    try {
      await request("/api/discussions", { method: "POST", body: JSON.stringify({ projectId, content, parentId: replyTo ?? undefined }) });
      setContent("");
      setReplyTo(null);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send message");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Communication" description={unread ? `${unread} unread discussion updates` : "Project discussions, replies and mentions."} />
      <NativeSelect className="max-w-sm" value={projectId} onChange={(event) => setProjectId(event.target.value)}>
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </NativeSelect>
      <div className="space-y-3 rounded-lg border border-border bg-card p-4">
        {messages.map((item) => (
          <div key={item.id} className="rounded-lg bg-secondary p-3 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <Avatar name={item.author.name} />
                <p className="font-medium">{item.author.name}</p>
              </div>
              <p className="text-[12px] text-muted">
                {formatDateTime(item.createdAt)}
                {item.edited ? " · edited" : ""}
              </p>
            </div>
            <p className="mt-2">{item.content}</p>
            {item.attachment ? (
              <Button
                size="sm"
                variant="outline"
                className="mt-2"
                onClick={async () => {
                  const data = await request<{ url: string }>(`/api/discussions/${item.id}/attachment-url`);
                  window.open(data.url.startsWith("http") ? data.url : `${API_URL}${data.url}`, "_blank");
                }}
              >
                Open attachment
              </Button>
            ) : null}
            {(item.replies ?? []).map((reply: any) => (
              <div key={reply.id} className="mt-2 border-l border-border pl-3">
                <p className="font-medium">{reply.author.name}</p>
                <p>{reply.content}</p>
              </div>
            ))}
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" variant="ghost" onClick={() => setReplyTo(item.id)}>
                Reply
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
        ))}
        {!messages.length ? <p className="text-sm text-muted">No discussion yet. Start the conversation.</p> : null}
      </div>
      <div className="flex gap-2">
        <Input value={content} onChange={(event) => setContent(event.target.value)} placeholder={replyTo ? "Write a reply" : "Write a message. Mention teammates with @email"} />
        <Button onClick={() => void send()} disabled={sending}>
          {sending ? "Sending..." : "Send"}
        </Button>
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

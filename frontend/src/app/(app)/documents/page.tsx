import { useSearchParams } from "@/lib/router";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { ChevronRight, Download, Folder, FolderOpen, FolderPlus, LayoutGrid, List, Image, ShieldCheck, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search-input";
import { PromptDialog } from "@/components/ui/prompt-dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { usePageActions } from "@/lib/page-actions";
import { useApi } from "@/hooks/use-api";
import { useApiQuery } from "@/hooks/use-api-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { queryClient } from "@/lib/query-client";
import { API_URL } from "@/lib/api";
import { cn, formatBytes, initials } from "@/lib/utils";

type DocumentRow = {
  id: string;
  name: string;
  fileName?: string;
  mimeType: string;
  size: number;
  createdAt: string;
  uploader?: { id: string; name: string } | null;
  folder?: { id: string; name: string } | null;
  project?: { id: string; name: string; projectCode?: string } | null;
};

type FolderRow = { id: string; name: string; projectId?: string };

const typeOptions = [
  { value: "", label: "All types" },
  { value: "pdf", label: "PDF" },
  { value: "sheet", label: "Spreadsheets" },
  { value: "doc", label: "Documents" },
  { value: "image", label: "Images" },
] as const;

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

function fileKind(mimeType: string, name: string) {
  const lower = `${mimeType} ${name}`.toLowerCase();
  if (lower.includes("pdf")) return { label: "PDF", className: "bg-[#FFF7ED] text-[#9A3412] dark:bg-[#3A2418] dark:text-[#FDBA74]" };
  if (lower.includes("sheet") || lower.endsWith(".xlsx") || lower.endsWith(".xls")) return { label: "XLSX", className: "bg-[#ECFDF5] text-[#065F46] dark:bg-[#163024] dark:text-[#86EFAC]" };
  if (lower.includes("word") || lower.endsWith(".docx") || lower.endsWith(".doc")) return { label: "DOCX", className: "bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#1C2A44] dark:text-[#93C5FD]" };
  if (lower.includes("presentation") || lower.endsWith(".pptx")) return { label: "PPTX", className: "bg-[#EEF2FF] text-[#3730A3] dark:bg-[#27254A] dark:text-[#C7D2FE]" };
  if (mimeType.startsWith("image/") || /\.(png|jpe?g)$/.test(lower)) return { label: name.toLowerCase().endsWith(".png") || mimeType === "image/png" ? "PNG" : "JPG", className: "bg-[#EEF2FF] text-[#3730A3] dark:bg-[#27254A] dark:text-[#C7D2FE]" };
  return { label: "FILE", className: "bg-secondary text-foreground" };
}

function matchesType(doc: DocumentRow, type: string) {
  if (!type) return true;
  const kind = fileKind(doc.mimeType, doc.name).label;
  if (type === "pdf") return kind === "PDF";
  if (type === "sheet") return kind === "XLSX";
  if (type === "doc") return kind === "DOCX" || kind === "PPTX";
  if (type === "image") return kind === "PNG" || kind === "JPG";
  return true;
}

function formatDocDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function folderIcon(name: string) {
  if (/approval/i.test(name)) return ShieldCheck;
  if (/media|image|photo/i.test(name)) return Image;
  return FolderOpen;
}

function folderTone(name: string) {
  if (/approval/i.test(name)) return "bg-[#FFF7ED] text-[#9A3412] dark:bg-[#3A2418] dark:text-[#FDBA74]";
  if (/media|image|photo/i.test(name)) return "bg-[#EEF2FF] text-[#3730A3] dark:bg-[#27254A] dark:text-[#C7D2FE]";
  return "bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#1C2A44] dark:text-[#93C5FD]";
}

function DocumentsPageInner() {
  const search = useSearchParams();
  const { request, token } = useApi();
  const fileRef = useRef<HTMLInputElement>(null);
  const [projectId, setProjectId] = useState(search.get("project") ?? "");
  const [projectReady, setProjectReady] = useState(Boolean(search.get("project")));
  const [folderKey, setFolderKey] = useState("");
  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q);
  const [typeFilter, setTypeFilter] = useState("");
  const [folderFormOpen, setFolderFormOpen] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [dragging, setDragging] = useState(false);
  const [view, setView] = useState<"list" | "grid">("list");
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const projectsQuery = useApiQuery<any[]>(["projects", "options"], "/api/projects?pageSize=50", { staleTime: 60_000 });
  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);
  const docParams = new URLSearchParams();
  if (projectId) docParams.set("projectId", projectId);
  if (debouncedQ) docParams.set("q", debouncedQ);
  const docsQuery = useApiQuery<DocumentRow[]>(["documents", projectId, debouncedQ], `/api/documents?${docParams.toString()}`);
  const foldersQuery = useApiQuery<FolderRow[]>(["documents", "folders", projectId], projectId ? `/api/documents/folders?projectId=${projectId}` : null);
  const allFolderQueries = useQueries({
    queries: projects.map((project) => ({
      queryKey: ["documents", "folders", project.id],
      enabled: Boolean(token) && !projectId && projects.length > 0,
      queryFn: () => request<FolderRow[]>(`/api/documents/folders?projectId=${project.id}`),
    })),
  });

  const docs = docsQuery.data ?? [];
  const folders = useMemo(() => {
    if (projectId) return foldersQuery.data ?? [];
    const names = new Map<string, FolderRow>();
    for (const query of allFolderQueries) {
      for (const folder of query.data ?? []) {
        if (!names.has(folder.name)) names.set(folder.name, folder);
      }
    }
    return [...names.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [projectId, foldersQuery.data, allFolderQueries]);
  const loading = docsQuery.isLoading && !docsQuery.data;

  useEffect(() => {
    if (projectReady || projectId || !projects[0]) return;
    setProjectId(projects[0].id);
    setProjectReady(true);
  }, [projectReady, projectId, projects]);

  const typedDocs = useMemo(() => docs.filter((doc) => matchesType(doc, typeFilter)), [docs, typeFilter]);
  const visibleDocs = useMemo(() => {
    if (!folderKey) return typedDocs;
    if (folderKey === "unfiled") return typedDocs.filter((doc) => !doc.folder);
    if (projectId) return typedDocs.filter((doc) => doc.folder?.id === folderKey);
    return typedDocs.filter((doc) => doc.folder?.name === folderKey);
  }, [typedDocs, folderKey, projectId]);
  const unfiledCount = typedDocs.filter((doc) => !doc.folder).length;

  function folderCount(folder: FolderRow) {
    if (projectId) return typedDocs.filter((doc) => doc.folder?.id === folder.id).length;
    return typedDocs.filter((doc) => doc.folder?.name === folder.name).length;
  }

  function folderSize(folder: FolderRow) {
    const files = projectId
      ? typedDocs.filter((doc) => doc.folder?.id === folder.id)
      : typedDocs.filter((doc) => doc.folder?.name === folder.name);
    return files.reduce((sum, doc) => sum + (doc.size || 0), 0);
  }

  function selectFolder(folder: FolderRow | null) {
    if (!folder) {
      setFolderKey("");
      return;
    }
    setFolderKey(projectId ? folder.id : folder.name);
  }

  async function load() {
    await queryClient.invalidateQueries({ queryKey: ["documents"] });
  }

  async function uploadFile(file: File) {
    if (!projectId) {
      toast.error("Choose a project before uploading");
      return;
    }
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("projectId", projectId);
      form.append("name", file.name);
      if (folderKey && folderKey !== "unfiled") form.append("folderId", folderKey);
      await request("/api/documents", { method: "POST", body: form });
      toast.success("Document uploaded");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    }
  }

  async function openDoc(id: string) {
    try {
      const data = await request<{ url: string }>(`/api/documents/${id}/url`);
      window.open(data.url.startsWith("http") ? data.url : `${API_URL}${data.url}`, "_blank");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open the file");
    }
  }

  async function onPick(file?: File | null) {
    if (file) await uploadFile(file);
    if (fileRef.current) fileRef.current.value = "";
  }

  const uploadControl = (
    <label className="inline-flex cursor-pointer">
      <Button size="sm" asChild>
        <span>
          <Upload className="h-3.5 w-3.5" />
          Upload File
        </span>
      </Button>
      <input
        type="file"
        className="sr-only"
        accept=".pdf,.docx,.xlsx,.pptx,.png,.jpg,.jpeg,.txt"
        onChange={(event) => void onPick(event.target.files?.[0])}
      />
    </label>
  );

  usePageActions(uploadControl, [projectId, folderKey]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader title="Documents" description="Centralized project files, folders, and media assets for Suro Bharati." />
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button size="sm" className="md:hidden" onClick={() => fileRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" />
            Upload File
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setFolderFormOpen((open) => !open)}>
            <FolderPlus className="h-3.5 w-3.5 text-muted" />
            New Folder
          </Button>
          <div className="inline-flex items-center rounded-lg border border-border bg-secondary p-0.5" role="group" aria-label="View mode">
            <button
              type="button"
              className={cn("rounded-md p-1.5 transition-colors", view === "list" ? "bg-card text-foreground shadow-[var(--shadow-card)]" : "text-muted hover:text-foreground")}
              aria-label="List view"
              onClick={() => setView("list")}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              className={cn("rounded-md p-1.5 transition-colors", view === "grid" ? "bg-card text-foreground shadow-[var(--shadow-card)]" : "text-muted hover:text-foreground")}
              aria-label="Grid view"
              onClick={() => setView("grid")}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {folderFormOpen ? (
        <div className="docs-folder-bar flex flex-col gap-2.5 rounded-xl border border-border bg-secondary/70 p-3 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-center gap-2">
            <Folder className="h-4 w-4 text-primary" />
            <Input
              className="h-8 text-xs"
              placeholder="Enter folder name (e.g. Jury Scoresheets)"
              value={folderName}
              onChange={(event) => setFolderName(event.target.value)}
              autoFocus
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={async () => {
                if (!projectId) {
                  toast.error("Choose a project before creating a folder");
                  return;
                }
                if (!folderName.trim()) return;
                try {
                  await request("/api/documents/folders", { method: "POST", body: JSON.stringify({ projectId, name: folderName.trim() }) });
                  setFolderName("");
                  setFolderFormOpen(false);
                  toast.success("Folder created");
                  await load();
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Could not create the folder");
                }
              }}
            >
              Create
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setFolderFormOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Folder filter">
          <button
            type="button"
            role="tab"
            aria-selected={!folderKey}
            onClick={() => setFolderKey("")}
            className={cn(
              "h-8 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors",
              !folderKey ? "bg-primary text-white shadow-[var(--shadow-card)]" : "bg-secondary text-muted hover:text-foreground",
            )}
          >
            All files ({typedDocs.length})
          </button>
          {folders.map((folder) => {
            const selected = folderKey === (projectId ? folder.id : folder.name);
            return (
              <button
                key={projectId ? folder.id : folder.name}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => selectFolder(folder)}
                className={cn(
                  "h-8 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors",
                  selected ? "bg-primary text-white shadow-[var(--shadow-card)]" : "bg-secondary text-muted hover:text-foreground",
                )}
              >
                {folder.name} ({folderCount(folder)})
              </button>
            );
          })}
          {unfiledCount > 0 ? (
            <button
              type="button"
              role="tab"
              aria-selected={folderKey === "unfiled"}
              onClick={() => setFolderKey("unfiled")}
              className={cn(
                "h-8 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors",
                folderKey === "unfiled" ? "bg-primary text-white shadow-[var(--shadow-card)]" : "bg-secondary text-muted hover:text-foreground",
              )}
            >
              Unfiled ({unfiledCount})
            </button>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput className="w-full sm:w-52" value={q} onChange={setQ} placeholder="Search files, folders..." />
          <NativeSelect
            className="h-8 w-auto min-w-44 px-3 text-xs font-medium"
            value={projectId}
            aria-label="Project"
            onChange={(event) => {
              setProjectId(event.target.value);
              setProjectReady(true);
              setFolderKey("");
            }}
          >
            <option value="">All Projects</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect className="h-8 w-auto min-w-32 px-3 text-xs font-medium" value={typeFilter} aria-label="File type" onChange={(event) => setTypeFilter(event.target.value)}>
            {typeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {folders.length > 0 ? (
        <section aria-label="Folders" className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-3">
          {folders.map((folder) => {
            const Icon = folderIcon(folder.name);
            return (
              <button
                key={projectId ? folder.id : folder.name}
                type="button"
                onClick={() => selectFolder(folder)}
                className="docs-folder-card flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/40 p-3.5 text-left transition-colors hover:bg-secondary/80"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", folderTone(folder.name))}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{folder.name}</p>
                    <p className="text-[11px] tabular-nums text-muted">
                      {folderCount(folder)} {folderCount(folder) === 1 ? "file" : "files"} · {formatBytes(folderSize(folder))}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted" />
              </button>
            );
          })}
        </section>
      ) : null}

      <label
        className={cn(
          "docs-dropzone flex cursor-pointer flex-col gap-3 rounded-xl border border-dashed border-[var(--border-strong)] bg-secondary/30 px-4 py-3.5 transition-colors hover:bg-primary-soft/40 sm:flex-row sm:items-center sm:justify-between",
          dragging && "docs-dropzone-active bg-primary-soft/40",
        )}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={async (event) => {
          event.preventDefault();
          setDragging(false);
          await onPick(event.dataTransfer.files[0]);
        }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-primary shadow-[var(--shadow-card)]">
            <Upload className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-foreground">Drop PDF, DOCX, XLSX, PPTX, PNG, JPG or TXT files here</p>
            <p className="text-[11px] text-muted">
              {projectId ? "The selected folder receives the upload when one is open" : "Choose a project before uploading"}
            </p>
          </div>
        </div>
        <span className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground shadow-[var(--shadow-card)]">Browse Files</span>
        <input
          ref={fileRef}
          type="file"
          className="sr-only"
          accept=".pdf,.docx,.xlsx,.pptx,.png,.jpg,.jpeg,.txt"
          onChange={(event) => void onPick(event.target.files?.[0])}
        />
      </label>

      {view === "list" ? (
        <section aria-label="Document List" className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-secondary/70 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="px-4 py-2.5">Document</th>
                  <th className="px-4 py-2.5">Folder</th>
                  <th className="px-4 py-2.5">Uploaded By</th>
                  <th className="px-4 py-2.5">Modified</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {loading ? (
                  <tr>
                    <td className="px-4 py-6 text-muted" colSpan={6}>
                      Loading documents...
                    </td>
                  </tr>
                ) : null}
                {!loading && visibleDocs.length === 0 ? (
                  <tr>
                    <td className="px-4 py-6 text-muted" colSpan={6}>
                      No documents match these filters. Upload the first file for this project.
                    </td>
                  </tr>
                ) : null}
                {visibleDocs.map((doc) => {
                  const kind = fileKind(doc.mimeType, doc.name);
                  return (
                    <tr key={doc.id} className="transition-colors hover:bg-secondary/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold", kind.className)}>{kind.label}</span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">{doc.name}</p>
                            <p className="text-[11px] tabular-nums text-muted">{formatBytes(doc.size)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-md bg-secondary px-2 py-0.5 font-medium text-muted">{doc.folder?.name ?? "Unfiled"}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold", toneFor(doc.uploader?.name))}>
                            {initials(doc.uploader?.name)}
                          </span>
                          <span className="text-foreground">{doc.uploader?.name ?? "—"}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted">{formatDocDate(doc.createdAt)}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted">{kind.label}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <button type="button" className="rounded-md p-1.5 text-muted hover:bg-secondary hover:text-foreground" aria-label="Preview file" onClick={() => void openDoc(doc.id)}>
                            <Download className="h-4 w-4" />
                          </button>
                          <Button size="sm" variant="ghost" onClick={() => { setRenameId(doc.id); setRenameValue(doc.name); }}>
                            Rename
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setDeleteId(doc.id)}>
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section aria-label="Document Grid" className="grid grid-cols-1 items-stretch gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleDocs.length === 0 ? <p className="text-xs text-muted">No documents match these filters.</p> : null}
          {visibleDocs.map((doc) => {
            const kind = fileKind(doc.mimeType, doc.name);
            return (
              <article key={doc.id} className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]">
                <div className="flex items-start justify-between gap-2">
                  <span className={cn("flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold", kind.className)}>{kind.label}</span>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted">{doc.folder?.name ?? "Unfiled"}</span>
                </div>
                <div>
                  <p className="truncate text-xs font-semibold text-foreground">{doc.name}</p>
                  <p className="mt-0.5 text-[11px] tabular-nums text-muted">
                    {doc.folder?.name ?? "Unfiled"} · {formatBytes(doc.size)} · {formatDocDate(doc.createdAt)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => void openDoc(doc.id)}>
                    Preview
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => { setRenameId(doc.id); setRenameValue(doc.name); }}>
                    Rename
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setDeleteId(doc.id)}>
                    Delete
                  </Button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <PromptDialog
        open={Boolean(renameId)}
        onOpenChange={(open) => {
          if (!open) setRenameId(null);
        }}
        title="Rename document"
        label="File name"
        defaultValue={renameValue}
        onSubmit={async (name) => {
          if (!renameId) return;
          await request(`/api/documents/${renameId}`, { method: "PATCH", body: JSON.stringify({ name }) });
          await load();
        }}
      />
      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
        title="Delete this document?"
        description="The file will be removed from the project."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleteId) return;
          await request(`/api/documents/${deleteId}`, { method: "DELETE" });
          toast.success("Document deleted");
          setDeleteId(null);
          await load();
        }}
      />
    </div>
  );
}

export default function DocumentsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading documents...</p>}>
      <DocumentsPageInner />
    </Suspense>
  );
}

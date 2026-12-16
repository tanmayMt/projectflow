import { useSearchParams } from "@/lib/router";
import { Suspense, useEffect, useMemo, useState } from "react";
import { FileText, LayoutGrid, List } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar } from "@/components/ui/filter-bar";
import { SearchInput } from "@/components/ui/search-input";
import { DataTable } from "@/components/ui/data-table";
import { PromptDialog } from "@/components/ui/prompt-dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { usePageActions } from "@/lib/page-actions";
import { useApi } from "@/hooks/use-api";
import { useApiQuery } from "@/hooks/use-api-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { queryClient } from "@/lib/query-client";
import { API_URL } from "@/lib/api";
import { formatBytes, formatDate } from "@/lib/utils";

function DocumentsPageInner() {
  const search = useSearchParams();
  const { request } = useApi();
  const [projectId, setProjectId] = useState(search.get("project") ?? "");
  const [folderId, setFolderId] = useState("");
  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q);
  const [mimeType, setMimeType] = useState("");
  const [folderName, setFolderName] = useState("");
  const [dragging, setDragging] = useState(false);
  const [view, setView] = useState<"table" | "grid">("table");
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const projectsQuery = useApiQuery<any[]>(["projects", "options"], "/api/projects?pageSize=50", { staleTime: 60_000 });
  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);
  const docParams = new URLSearchParams();
  if (projectId) docParams.set("projectId", projectId);
  if (debouncedQ) docParams.set("q", debouncedQ);
  if (mimeType) docParams.set("mimeType", mimeType);
  if (folderId) docParams.set("folderId", folderId);
  const docsQuery = useApiQuery<any[]>(["documents", projectId, debouncedQ, mimeType, folderId], `/api/documents?${docParams.toString()}`);
  const foldersQuery = useApiQuery<any[]>(["documents", "folders", projectId], projectId ? `/api/documents/folders?projectId=${projectId}` : null);
  const docs = docsQuery.data ?? [];
  const folders = foldersQuery.data ?? [];
  const loading = docsQuery.isLoading && !docsQuery.data;

  useEffect(() => {
    if (!projectId && projects[0]) setProjectId(projects[0].id);
  }, [projectId, projects]);

  async function load() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["documents"] }),
    ]);
  }

  async function uploadFile(file: File) {
    if (!projectId) return;
    const form = new FormData();
    form.append("file", file);
    form.append("projectId", projectId);
    form.append("name", file.name);
    if (folderId) form.append("folderId", folderId);
    await request("/api/documents", { method: "POST", body: form });
    toast.success("Document uploaded");
    await load();
  }

  async function openDoc(id: string) {
    const data = await request<{ url: string }>(`/api/documents/${id}/url`);
    window.open(data.url.startsWith("http") ? data.url : `${API_URL}${data.url}`, "_blank");
  }

  usePageActions(
    <label className="inline-flex">
      <Button size="sm" asChild>
        <span>Upload</span>
      </Button>
      <input
        type="file"
        className="hidden"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (file) await uploadFile(file);
        }}
      />
    </label>,
    [projectId, folderId],
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Documents"
        actions={
          <label className="inline-flex cursor-pointer">
            <Button asChild>
              <span>Upload</span>
            </Button>
            <input
              type="file"
              className="hidden"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (file) await uploadFile(file);
              }}
            />
          </label>
        }
      />
      <FilterBar>
        <NativeSelect className="w-48" value={projectId} onChange={(event) => { setProjectId(event.target.value); setFolderId(""); }}>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </NativeSelect>
        <SearchInput className="w-full max-w-xs" value={q} onChange={setQ} placeholder="Search documents" />
        <NativeSelect className="w-44" value={mimeType} onChange={(event) => setMimeType(event.target.value)}>
          <option value="">All types</option>
          <option value="application/pdf">PDF</option>
          <option value="image/png">PNG</option>
          <option value="image/jpeg">JPEG</option>
          <option value="text/plain">Text</option>
        </NativeSelect>
        <Input className="max-w-xs" placeholder="New folder name" value={folderName} onChange={(event) => setFolderName(event.target.value)} />
        <Button
          variant="outline"
          onClick={async () => {
            if (!folderName.trim() || !projectId) return;
            await request("/api/documents/folders", { method: "POST", body: JSON.stringify({ projectId, name: folderName }) });
            setFolderName("");
            toast.success("Folder created");
            await load();
          }}
        >
          Create folder
        </Button>
        <Button type="button" variant={view === "table" ? "default" : "outline"} size="icon" onClick={() => setView("table")} aria-label="Table view">
          <List className="h-4 w-4" />
        </Button>
        <Button type="button" variant={view === "grid" ? "default" : "outline"} size="icon" onClick={() => setView("grid")} aria-label="Grid view">
          <LayoutGrid className="h-4 w-4" />
        </Button>
      </FilterBar>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={!folderId ? "default" : "outline"} onClick={() => setFolderId("")}>
          All files
        </Button>
        {folders.map((folder) => (
          <Button key={folder.id} size="sm" variant={folderId === folder.id ? "default" : "outline"} onClick={() => setFolderId(folder.id)}>
            {folder.name}
          </Button>
        ))}
      </div>
      <div
        className={`rounded-lg border border-dashed p-6 text-center text-sm ${dragging ? "border-primary bg-secondary" : "border-border"}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={async (event) => {
          event.preventDefault();
          setDragging(false);
          const file = event.dataTransfer.files[0];
          if (file) await uploadFile(file);
        }}
      >
        Drop a PDF, DOCX, XLSX, PPTX, PNG, JPG or TXT file here, or choose a file.
        <Input
          className="mx-auto mt-3 max-w-sm"
          type="file"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (file) await uploadFile(file);
          }}
        />
      </div>
      {view === "table" ? (
        <DataTable
          loading={loading}
          rows={docs}
          emptyTitle="No documents"
          emptyDescription="Upload the first file for this project."
          columns={[
            {
              key: "name",
              header: "File",
              sortable: true,
              render: (row) => (
                <span className="inline-flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted" />
                  {row.name}
                </span>
              ),
            },
            { key: "mimeType", header: "Type", sortable: true, render: (row) => row.mimeType },
            { key: "size", header: "Size", sortable: true, sortValue: (row) => row.size, render: (row) => formatBytes(row.size) },
            { key: "uploader", header: "Uploaded by", render: (row) => row.uploader?.name ?? "—" },
            { key: "createdAt", header: "Date", sortable: true, sortValue: (row) => row.createdAt, render: (row) => formatDate(row.createdAt) },
            {
              key: "actions",
              header: "Actions",
              render: (row) => (
                <div className="flex gap-1">
                  <Button size="sm" variant="outline" onClick={() => openDoc(row.id)}>
                    Preview
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setRenameId(row.id);
                      setRenameValue(row.name);
                    }}
                  >
                    Rename
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => setDeleteId(row.id)}>
                    Delete
                  </Button>
                </div>
              ),
            },
          ]}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {docs.map((doc) => (
            <div key={doc.id} className="rounded-lg border border-border p-4">
              <FileText className="h-5 w-5 text-muted" />
              <p className="mt-2 text-sm font-medium">{doc.name}</p>
              <p className="text-[12px] text-muted">
                {formatBytes(doc.size)} · {doc.uploader?.name}
              </p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => openDoc(doc.id)}>
                  Preview
                </Button>
                <Button size="sm" variant="outline" onClick={() => { setRenameId(doc.id); setRenameValue(doc.name); }}>
                  Rename
                </Button>
              </div>
            </div>
          ))}
        </div>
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

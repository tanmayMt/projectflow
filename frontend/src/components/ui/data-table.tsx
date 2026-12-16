import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { EmptyState } from "@/components/ui/empty";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export type DataTableColumn<T> = {
  key: string;
  header: string;
  sortable?: boolean;
  className?: string;
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
};

export function DataTable<T extends { id: string }>({
  columns,
  rows,
  loading = false,
  emptyTitle = "No records",
  emptyDescription = "There is nothing to show for the current filters.",
  pageSize = 10,
  selectable = false,
  selectedIds,
  onSelectedChange,
  onRowClick,
  page: controlledPage,
  pageCount: controlledPageCount,
  onPageChange,
}: {
  columns: DataTableColumn<T>[];
  rows: T[];
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  pageSize?: number;
  selectable?: boolean;
  selectedIds?: string[];
  onSelectedChange?: (ids: string[]) => void;
  onRowClick?: (row: T) => void;
  page?: number;
  pageCount?: number;
  onPageChange?: (page: number) => void;
}) {
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const sorted = useMemo(() => {
    if (!sortKey) return rows;
    const column = columns.find((item) => item.key === sortKey);
    return [...rows].sort((a, b) => {
      const left = column?.sortValue ? column.sortValue(a) : String((a as Record<string, unknown>)[sortKey] ?? "");
      const right = column?.sortValue ? column.sortValue(b) : String((b as Record<string, unknown>)[sortKey] ?? "");
      if (left < right) return sortDir === "asc" ? -1 : 1;
      if (left > right) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
  }, [columns, rows, sortDir, sortKey]);

  const localPageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const pageCount = controlledPageCount ?? localPageCount;
  const currentPage = Math.min(controlledPage ?? page, pageCount);
  const visible = controlledPageCount ? sorted : sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const selected = selectedIds ?? [];

  function toggleSort(key: string) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(1);
  }

  function toggleAll() {
    if (!onSelectedChange) return;
    const ids = visible.map((row) => row.id);
    const allSelected = ids.every((id) => selected.includes(id));
    onSelectedChange(allSelected ? selected.filter((id) => !ids.includes(id)) : [...new Set([...selected, ...ids])]);
  }

  if (loading) {
    return (
      <div className="space-y-2 rounded-xl border border-border bg-card p-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-9" />
        ))}
      </div>
    );
  }

  if (!rows.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-border bg-secondary text-[12px] text-muted">
            <tr>
              {selectable ? (
                <th className="w-10 px-3 py-2">
                  <input type="checkbox" checked={visible.length > 0 && visible.every((row) => selected.includes(row.id))} onChange={toggleAll} aria-label="Select visible rows" />
                </th>
              ) : null}
              {columns.map((column) => (
                <th key={column.key} className={cn("px-3 py-2 font-medium", column.className)}>
                  {column.sortable ? (
                    <button type="button" className="inline-flex items-center gap-1" onClick={() => toggleSort(column.key)}>
                      {column.header}
                      {sortKey === column.key ? sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" /> : <ArrowUpDown className="h-3 w-3" />}
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr
                key={row.id}
                className={cn("border-t border-border hover:bg-secondary/70", onRowClick && "cursor-pointer")}
                onClick={() => onRowClick?.(row)}
              >
                {selectable ? (
                  <td className="px-3 py-2" onClick={(event) => event.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selected.includes(row.id)}
                      onChange={() => onSelectedChange?.(selected.includes(row.id) ? selected.filter((id) => id !== row.id) : [...selected, row.id])}
                      aria-label="Select row"
                    />
                  </td>
                ) : null}
                {columns.map((column) => (
                  <td key={column.key} className={cn("px-3 py-2 align-middle", column.className)}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination
        page={currentPage}
        pageCount={pageCount}
        onPageChange={(next) => {
          setPage(next);
          onPageChange?.(next);
        }}
      />
    </div>
  );
}

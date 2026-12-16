import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "Select",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = options.find((option) => option.value === value);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((option) => option.label.toLowerCase().includes(needle));
  }, [options, query]);

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        className="flex h-9 w-full items-center justify-between rounded-lg border border-border bg-card px-3 text-left text-sm"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
      >
        <span className="truncate">{selected?.label ?? placeholder}</span>
      </button>
      {open ? (
        <div className="absolute z-40 mt-1 w-full min-w-[12rem] rounded-xl border border-border bg-card p-2 shadow-[var(--shadow-card)]">
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${placeholder.toLowerCase()}`} aria-label={`Search ${placeholder}`} />
          <div className="mt-1 max-h-48 overflow-y-auto">
            <button
              type="button"
              className="block w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-secondary"
              onClick={() => {
                onChange("");
                setOpen(false);
                setQuery("");
              }}
            >
              {placeholder}
            </button>
            {filtered.map((option) => (
              <button
                key={option.value}
                type="button"
                className="block w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-secondary"
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                  setQuery("");
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

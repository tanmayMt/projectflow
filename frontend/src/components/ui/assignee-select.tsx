import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AssigneeSelect({
  members,
  value,
  onChange,
  disabled = false,
}: {
  members: { id: string; name: string }[];
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return members;
    return members.filter((member) => member.name.toLowerCase().includes(needle));
  }, [members, query]);

  function toggle(id: string) {
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);
  }

  return (
    <div className="space-y-2 rounded-lg border border-border bg-card p-2">
      <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search members" aria-label="Search members" />
      <div className="max-h-40 space-y-1 overflow-y-auto">
      {members.length === 0 ? <p className="text-[13px] text-muted">No project members available.</p> : null}
      {visible.map((member) => (
        <label key={member.id} className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={value.includes(member.id)} disabled={disabled} onChange={() => toggle(member.id)} />
          {member.name}
        </label>
      ))}
      {!members.length ? null : <Label className="sr-only">Assignees</Label>}
      </div>
    </div>
  );
}

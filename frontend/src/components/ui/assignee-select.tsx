import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type AssigneeOption = {
  id: string;
  name: string;
  role?: string;
  allocated?: boolean;
};

function roleLabel(role?: string) {
  if (role === "PROJECT_MANAGER") return "Project manager";
  if (role === "TEAM_MEMBER") return "Team member";
  if (role === "ADMIN") return "Administrator";
  return "";
}

export function AssigneeSelect({
  members,
  value,
  onChange,
  disabled = false,
  searchPlaceholder = "Search assignees",
  emptyLabel = "No eligible assignees available.",
}: {
  members: AssigneeOption[];
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
  searchPlaceholder?: string;
  emptyLabel?: string;
}) {
  const [query, setQuery] = useState("");
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return members;
    return members.filter((member) => `${member.name} ${roleLabel(member.role)}`.toLowerCase().includes(needle));
  }, [members, query]);

  function toggle(id: string) {
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);
  }

  return (
    <div className="space-y-2 rounded-lg border border-border bg-card p-2">
      <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} />
      <div className="max-h-40 space-y-1 overflow-y-auto">
        {members.length === 0 ? <p className="text-[13px] text-muted">{emptyLabel}</p> : null}
        {visible.length === 0 && members.length > 0 ? <p className="text-[13px] text-muted">No matching assignees.</p> : null}
        {visible.map((member) => (
          <label key={member.id} className="flex items-start gap-2 text-sm">
            <input
              className="mt-0.5"
              type="checkbox"
              checked={value.includes(member.id)}
              disabled={disabled}
              onChange={() => toggle(member.id)}
            />
            <span className="min-w-0">
              <span className="block truncate">{member.name}</span>
              <span className="block text-[11px] text-muted">
                {[roleLabel(member.role), member.allocated === false ? "Not allocated" : ""].filter(Boolean).join(" · ")}
              </span>
            </span>
          </label>
        ))}
        {!members.length ? null : <Label className="sr-only">Assignees</Label>}
      </div>
    </div>
  );
}

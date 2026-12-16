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
  function toggle(id: string) {
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);
  }

  return (
    <div className="max-h-40 space-y-1 overflow-y-auto rounded-[6px] border border-border p-2">
      {members.length === 0 ? <p className="text-[13px] text-muted">No project members available.</p> : null}
      {members.map((member) => (
        <label key={member.id} className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={value.includes(member.id)} disabled={disabled} onChange={() => toggle(member.id)} />
          {member.name}
        </label>
      ))}
      {!members.length ? null : <Label className="sr-only">Assignees</Label>}
    </div>
  );
}

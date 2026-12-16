import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { useApi } from "@/hooks/use-api";
import { useApiQuery } from "@/hooks/use-api-query";

export default function ProfilePage() {
  const { request, user } = useApi();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", designation: "", department: "", phone: "", bio: "" });

  const profileQuery = useApiQuery<any>(["users", user?.id], user?.id ? `/api/users/${user.id}` : null);

  useEffect(() => {
    const data = profileQuery.data;
    if (!data) return;
    setForm({
      name: data.name ?? "",
      designation: data.designation ?? "",
      department: data.department ?? "",
      phone: data.phone ?? "",
      bio: data.bio ?? "",
    });
  }, [profileQuery.data]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!user?.id) return;
    setSaving(true);
    try {
      await request(`/api/users/${user.id}`, { method: "PATCH", body: JSON.stringify(form) });
      toast.success("Profile updated");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-xl space-y-4">
      <PageHeader title="My Profile" />
      <Card>
        <CardContent>
          <form className="space-y-3" onSubmit={onSubmit}>
            <div className="space-y-1">
              <Label required>Name</Label>
              <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
            </div>
            <div className="space-y-1">
              <Label>Designation</Label>
              <Input value={form.designation} onChange={(event) => setForm({ ...form, designation: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Department</Label>
              <Input value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Phone</Label>
              <Input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Bio</Label>
              <Textarea value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} />
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save profile"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

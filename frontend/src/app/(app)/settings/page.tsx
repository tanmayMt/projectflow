import { FormEvent, useEffect, useState } from "react";
import { Bell, Check, Lock, Monitor, Moon, Palette, Sun, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Avatar } from "@/components/ui/avatar-group";
import { useApi } from "@/hooks/use-api";
import { useApiQuery } from "@/hooks/use-api-query";
import { useAuth } from "@/lib/auth";
import { roleLabel } from "@/lib/utils";
import { useNotificationPrefs, writeNotificationPrefs, type NotificationPrefs } from "@/lib/notification-prefs";
import { cn } from "@/lib/utils";

const sections = [
  { id: "sec-profile", label: "Profile & Identity", icon: UserRound },
  { id: "sec-appearance", label: "Appearance", icon: Palette },
  { id: "sec-security", label: "Security & Password", icon: Lock },
  { id: "sec-notifications", label: "Notifications", icon: Bell },
] as const;

export default function SettingsPage() {
  const { request, user } = useApi();
  const { retrySession } = useAuth();
  const { theme, setTheme } = useTheme();
  const profileQuery = useApiQuery<{ name: string; email: string; designation?: string | null; role: string }>(
    ["users", user?.id],
    user?.id ? `/api/users/${user.id}` : null,
  );
  const [section, setSection] = useState<(typeof sections)[number]["id"]>("sec-profile");
  const [name, setName] = useState("");
  const [designation, setDesignation] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const storedPrefs = useNotificationPrefs(user?.id);
  const [prefs, setPrefs] = useState<NotificationPrefs>(storedPrefs);

  useEffect(() => {
    const data = profileQuery.data;
    if (!data) return;
    setName(data.name ?? "");
    setDesignation(data.designation ?? "");
  }, [profileQuery.data]);

  useEffect(() => {
    setPrefs(storedPrefs);
  }, [storedPrefs]);

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!user?.id) return;
    setSavingProfile(true);
    try {
      await request(`/api/users/${user.id}`, { method: "PATCH", body: JSON.stringify({ name, designation }) });
      retrySession();
      toast.success("Profile details updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update profile");
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword(event: FormEvent) {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("New password and confirmation do not match");
      return;
    }
    setSavingPassword(true);
    try {
      await request("/api/auth/change-password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) });
      toast.success("Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not change password");
    } finally {
      setSavingPassword(false);
    }
  }

  function updatePref<K extends keyof NotificationPrefs>(key: K, value: NotificationPrefs[K]) {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    writeNotificationPrefs(user?.id, next);
    toast.success("Notification preferences saved.");
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        description="Manage your account identity, workspace appearance, security credentials, and notifications."
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[210px_minmax(0,1fr)]">
        <nav aria-label="Settings Sections" className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:pb-0">
          {sections.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={cn(
                  "flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-xs transition-colors",
                  active ? "bg-secondary font-semibold text-foreground" : "font-medium text-muted hover:bg-secondary/60 hover:text-foreground",
                )}
                onClick={() => setSection(item.id)}
              >
                <Icon className={cn("h-4 w-4", active ? "text-primary" : "")} />
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="flex max-w-2xl flex-col gap-5">
          <section id="sec-profile" className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar name={name || user?.name} className="h-11 w-11 text-sm" />
                <div>
                  <h2 className="text-sm font-semibold text-foreground">Profile & Identity</h2>
                  <p className="text-xs text-muted">Your workspace display name and administrative role.</p>
                </div>
              </div>
              <span className="rounded-full bg-[#EEF2FF] px-2.5 py-1 text-[11px] font-semibold text-[#3730A3] dark:bg-[#27254A] dark:text-[#C7D2FE]">
                {roleLabel(user?.role)}
              </span>
            </div>

            <form className="grid grid-cols-1 gap-3.5 border-t border-border pt-2 sm:grid-cols-2" onSubmit={saveProfile}>
              <div>
                <Label htmlFor="prof-name">Full Name</Label>
                <Input id="prof-name" className="mt-1 h-9 text-xs" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} />
              </div>
              <div>
                <Label htmlFor="prof-desig">Designation</Label>
                <Input id="prof-desig" className="mt-1 h-9 text-xs" value={designation} onChange={(event) => setDesignation(event.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="prof-email">Email Address</Label>
                <Input id="prof-email" className="mt-1 h-9 bg-secondary text-xs text-muted" value={profileQuery.data?.email ?? user?.email ?? ""} readOnly />
              </div>
              <div className="flex justify-end sm:col-span-2">
                <Button type="submit" variant="outline" size="sm" loading={savingProfile}>
                  Save Profile
                </Button>
              </div>
            </form>
          </section>

          <section id="sec-appearance" className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Appearance</h2>
              <p className="mt-0.5 text-xs text-muted">Choose how ProjectFlow looks across your Suro Bharati sessions.</p>
            </div>
            <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-3">
              {(
                [
                  { key: "light", label: "Light", icon: Sun },
                  { key: "dark", label: "Dark", icon: Moon },
                  { key: "system", label: "System", icon: Monitor },
                ] as const
              ).map((item) => {
                const selected = theme === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={cn(
                      "flex flex-col gap-2.5 rounded-xl p-3 text-left transition-colors",
                      selected ? "border-2 border-primary bg-[var(--primary-soft)]/40" : "border border-border bg-card hover:border-[var(--border-strong)]",
                    )}
                    onClick={() => {
                      setTheme(item.key);
                      toast.success(`Theme set to ${item.label}.`);
                    }}
                  >
                    <div
                      className={cn(
                        "flex h-14 flex-col justify-between rounded-lg border p-2",
                        item.key === "dark" ? "border-[#27272A] bg-[#18181B]" : item.key === "system" ? "overflow-hidden p-0" : "border-border bg-background",
                      )}
                    >
                      {item.key === "system" ? (
                        <div className="grid h-full grid-cols-2">
                          <div className="flex flex-col justify-between bg-background p-2">
                            <span className="h-2 w-2 rounded-full bg-primary" />
                            <span className="h-4 rounded border border-border bg-card" />
                          </div>
                          <div className="flex flex-col justify-between bg-[#18181B] p-2">
                            <span className="h-2 w-2 rounded-full bg-primary" />
                            <span className="h-4 rounded bg-[#27272A]" />
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full bg-primary" />
                            <span className={cn("h-1.5 w-10 rounded", item.key === "dark" ? "bg-[#27272A]" : "bg-[var(--border-strong)]")} />
                          </div>
                          <div className={cn("h-5 rounded", item.key === "dark" ? "bg-[#27272A]" : "border border-border bg-card")} />
                        </>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className={cn("text-xs", selected ? "font-semibold text-foreground" : "font-medium text-foreground")}>{item.label}</span>
                      {selected ? <Check className="h-3.5 w-3.5 text-primary" /> : <item.icon className="h-3.5 w-3.5 text-muted" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section id="sec-security" className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Security & Password</h2>
              <p className="mt-0.5 text-xs text-muted">Update your password and review active login sessions.</p>
            </div>
            <form className="flex flex-col gap-3.5" onSubmit={savePassword}>
              <div>
                <Label htmlFor="cur-pass" required>
                  Current Password
                </Label>
                <Input
                  id="cur-pass"
                  type="password"
                  className="mt-1 h-9 text-xs"
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  required
                />
              </div>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <Label htmlFor="new-pass" required>
                    New Password
                  </Label>
                  <Input
                    id="new-pass"
                    type="password"
                    className="mt-1 h-9 text-xs"
                    placeholder="Minimum 8 characters"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    required
                    minLength={8}
                  />
                </div>
                <div>
                  <Label htmlFor="conf-pass" required>
                    Confirm New Password
                  </Label>
                  <Input
                    id="conf-pass"
                    type="password"
                    className="mt-1 h-9 text-xs"
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    required
                    minLength={8}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-[11px] text-muted">Use at least 8 characters.</span>
                <Button type="submit" size="sm" loading={savingPassword}>
                  Update Password
                </Button>
              </div>
            </form>
            <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--success-soft)] text-[var(--success)]">
                  <Monitor className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-medium text-foreground">This browser · Current session</p>
                  <p className="text-[11px] text-muted">Active now</p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={revoking}
                onClick={async () => {
                  setRevoking(true);
                  try {
                    await request("/api/auth/sessions/revoke-others", { method: "POST" });
                    toast.success("Other sessions signed out.");
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Could not sign out other sessions");
                  } finally {
                    setRevoking(false);
                  }
                }}
              >
                Sign out others
              </Button>
            </div>
          </section>

          <section id="sec-notifications" className="flex flex-col gap-3.5 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Notifications</h2>
              <p className="mt-0.5 text-xs text-muted">Control which workspace events appear in your in-app notifications.</p>
            </div>
            <div className="divide-y divide-border">
              <label className="flex cursor-pointer items-center justify-between gap-4 py-2.5">
                <div>
                  <p className="text-xs font-medium text-foreground">Direct Mentions</p>
                  <p className="text-[11px] text-muted">Show an alert when teammates mention you in comments or Communication.</p>
                </div>
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border accent-[var(--primary)]"
                  checked={prefs.mentions}
                  onChange={(event) => updatePref("mentions", event.target.checked)}
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-4 py-2.5">
                <div>
                  <p className="text-xs font-medium text-foreground">Overdue Deliverable Alerts</p>
                  <p className="text-[11px] text-muted">Show deadline and overdue reminders for assigned tasks.</p>
                </div>
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border accent-[var(--primary)]"
                  checked={prefs.overdue}
                  onChange={(event) => updatePref("overdue", event.target.checked)}
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-4 py-2.5">
                <div>
                  <p className="text-xs font-medium text-foreground">Weekly Workspace Digest</p>
                  <p className="text-[11px] text-muted">Keep a weekly in-app snapshot preference for project activity.</p>
                </div>
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border accent-[var(--primary)]"
                  checked={prefs.digest}
                  onChange={(event) => updatePref("digest", event.target.checked)}
                />
              </label>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

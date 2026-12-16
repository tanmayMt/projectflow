import { FormEvent, useState } from "react";
import { ArrowRight, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { useRouter } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthLabel, AuthShell } from "@/components/auth/auth-shell";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function RegisterPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "", designation: "", department: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await api("/api/auth/register", { method: "POST", body: JSON.stringify(form) });
      await login(form.email, form.password);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Create your account" subtitle="Join your Suro Bharati team to track projects, sprints, and tasks.">
      <form className="flex flex-col gap-3.5" onSubmit={onSubmit}>
        <div className="flex flex-col gap-1.5">
          <AuthLabel htmlFor="fullname" required>
            Full Name
          </AuthLabel>
          <div className="relative">
            <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              id="fullname"
              autoComplete="name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="Your full name"
              required
              className="h-10 rounded-md pl-9 pr-3 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <AuthLabel htmlFor="email" required>
            Work Email
          </AuthLabel>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              placeholder="name@surobharati.org"
              required
              className="h-10 rounded-md pl-9 pr-3 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <AuthLabel htmlFor="password" required>
            Password
          </AuthLabel>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              placeholder="At least 8 characters"
              required
              minLength={8}
              className="h-10 rounded-md pl-9 pr-10 text-xs"
            />
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-foreground"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <AuthLabel htmlFor="designation">Designation</AuthLabel>
            <Input
              id="designation"
              value={form.designation}
              onChange={(event) => setForm({ ...form, designation: event.target.value })}
              className="h-10 rounded-md text-xs"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <AuthLabel htmlFor="department">Department</AuthLabel>
            <Input
              id="department"
              value={form.department}
              onChange={(event) => setForm({ ...form, department: event.target.value })}
              className="h-10 rounded-md text-xs"
            />
          </div>
        </div>

        {error ? <p className="text-sm text-danger">{error}</p> : null}

        <Button type="submit" className="mt-1 h-10 w-full rounded-md text-xs font-semibold" disabled={loading}>
          <span>{loading ? "Creating account..." : "Create workspace account"}</span>
          {!loading ? <ArrowRight className="h-4 w-4" /> : null}
        </Button>
      </form>
    </AuthShell>
  );
}

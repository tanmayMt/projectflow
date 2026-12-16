import { FormEvent, useState } from "react";
import { Link, useRouter } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("admin@projectflow.demo");
  const [password, setPassword] = useState("Admin@123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await login(email, password);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid email or password");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-secondary p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-[6px] bg-primary text-xs font-semibold text-white">PF</div>
          <p className="text-[12px] font-medium text-muted">Suro Bharati Sangeet Kala Kendra</p>
          <CardTitle className="text-xl">Sign in to ProjectFlow</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="space-y-1">
              <Label htmlFor="email" required>
                Email
              </Label>
              <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label htmlFor="password" required>
                Password
              </Label>
              <Input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            </div>
            {error ? <p className="text-sm text-danger">{error}</p> : null}
            <Button className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign in"}
            </Button>
          </form>
          <p className="mt-4 text-sm text-muted">
            New team member?{" "}
            <Link href="/register" className="font-medium text-primary">
              Create an account
            </Link>
          </p>
          <div className="mt-4 rounded-[6px] bg-secondary p-3 text-[12px] text-muted">
            <p>Admin: admin@projectflow.demo / Admin@123</p>
            <p>Manager: ananya.pm@projectflow.demo / Manager@123</p>
            <p>Member: kavya.member@projectflow.demo / Member@123</p>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}

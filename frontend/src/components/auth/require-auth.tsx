import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth";

function AuthLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-sm space-y-3">
        <div className="h-8 w-40 animate-pulse rounded-[6px] bg-secondary" />
        <div className="h-24 animate-pulse rounded-lg bg-secondary" />
        <div className="h-24 animate-pulse rounded-lg bg-secondary" />
      </div>
    </div>
  );
}

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") return <AuthLoading />;

  if (status !== "authenticated") {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return children;
}

export function GuestOnly({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();

  if (status === "loading") return <AuthLoading />;

  if (status === "authenticated") {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

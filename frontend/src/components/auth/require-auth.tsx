import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth";

function AuthLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted">
      Loading ProjectFlow...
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

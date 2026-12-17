import { Navigate, useLocation } from "react-router-dom";
import { AppLoader } from "@/components/ui/app-loader";
import { useAuth } from "@/lib/auth";

function AuthLoading() {
  const { sessionError, retrySession } = useAuth();
  return <AppLoader error={sessionError} onRetry={sessionError ? retrySession : undefined} />;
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

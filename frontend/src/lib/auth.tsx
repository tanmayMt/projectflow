import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";

export type Role = "ADMIN" | "PROJECT_MANAGER" | "TEAM_MEMBER";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  image?: string | null;
  role: Role;
  status?: string;
};

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

type AuthContextValue = {
  token: string | null;
  user: AuthUser | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const TOKEN_KEY = "projectflow.token";
const USER_KEY = "projectflow.user";

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  const persist = useCallback((nextToken: string, nextUser: AuthUser) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
    setStatus("authenticated");
  }, []);

  const clear = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  useEffect(() => {
    const storedToken = localStorage.getItem(TOKEN_KEY);
    const storedUser = readStoredUser();
    if (!storedToken) {
      setStatus("unauthenticated");
      return;
    }

    setToken(storedToken);
    if (storedUser) setUser(storedUser);

    api<AuthUser>("/api/auth/me", { token: storedToken })
      .then((me) => {
        persist(storedToken, me);
      })
      .catch((error) => {
        const status = error instanceof ApiError ? error.status : 0;
        if (status === 401 || status === 403) {
          clear();
          return;
        }
        if (storedUser) {
          setStatus("authenticated");
          return;
        }
        clear();
      });
  }, [clear, persist]);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await api<{ token: string; user: AuthUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      persist(result.token, result.user);
    },
    [persist],
  );

  const logout = useCallback(async () => {
    const current = localStorage.getItem(TOKEN_KEY);
    try {
      if (current) await api("/api/auth/logout", { method: "POST", token: current });
    } catch (error) {
      if (!(error instanceof ApiError)) {
        // Local session is still cleared so the user can sign in again.
      }
    } finally {
      clear();
    }
  }, [clear]);

  const value = useMemo(
    () => ({ token, user, status, login, logout }),
    [token, user, status, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}

export function useSession() {
  const { token, user, status } = useAuth();
  return {
    data: user && token ? { accessToken: token, user } : null,
    status,
  };
}

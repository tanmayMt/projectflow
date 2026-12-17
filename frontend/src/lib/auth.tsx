import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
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
  sessionError: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  retrySession: () => void;
};

const TOKEN_KEY = "projectflow.token";
const USER_KEY = "projectflow.user";
const SESSION_TIMEOUT_MS = 12_000;

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

function isAbortError(error: unknown) {
  if (axios.isCancel(error)) return true;
  return error instanceof DOMException
    ? error.name === "AbortError"
    : error instanceof Error && (error.name === "AbortError" || error.name === "CanceledError" || /aborted|canceled|cancelled/i.test(error.message));
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [sessionError, setSessionError] = useState<string | null>(null);
  const verifyId = useRef(0);

  const persist = useCallback((nextToken: string, nextUser: AuthUser) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
    setSessionError(null);
    setStatus("authenticated");
  }, []);

  const clear = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    setSessionError(null);
    setStatus("unauthenticated");
  }, []);

  const verifySession = useCallback(() => {
    const storedToken = localStorage.getItem(TOKEN_KEY);
    const storedUser = readStoredUser();
    const requestId = ++verifyId.current;

    if (!storedToken) {
      setSessionError(null);
      setStatus("unauthenticated");
      return () => {};
    }

    setToken(storedToken);
    if (storedUser) setUser(storedUser);
    setSessionError(null);
    setStatus("loading");

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), SESSION_TIMEOUT_MS);

    api<AuthUser>("/api/auth/me", { token: storedToken, signal: controller.signal })
      .then((me) => {
        if (verifyId.current !== requestId) return;
        persist(storedToken, me);
      })
      .catch((error) => {
        if (verifyId.current !== requestId) return;
        const statusCode = error instanceof ApiError ? error.status : 0;
        if (statusCode === 401 || statusCode === 403) {
          clear();
          return;
        }
        if (isAbortError(error) || statusCode === 0 || statusCode >= 500) {
          if (storedUser) {
            setStatus("authenticated");
            setSessionError(null);
            return;
          }
          setStatus("loading");
          setSessionError("The workspace could not be loaded. Check the connection and try again.");
          return;
        }
        if (storedUser) {
          setStatus("authenticated");
          return;
        }
        clear();
      })
      .finally(() => window.clearTimeout(timer));

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [clear, persist]);

  useEffect(() => verifySession(), [verifySession]);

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
    () => ({ token, user, status, sessionError, login, logout, retrySession: verifySession }),
    [token, user, status, sessionError, login, logout, verifySession],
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

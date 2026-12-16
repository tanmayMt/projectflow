import { useCallback } from "react";
import { useSession } from "@/lib/auth";
import { api, apiWithMeta } from "@/lib/api";

export function useApi() {
  const { data } = useSession();
  const token = data?.accessToken;

  const request = useCallback(
    <T = any,>(path: string, options: RequestInit = {}) => {
      if (!token) return Promise.reject(new Error("Not authenticated"));
      return api<T>(path, { ...options, token });
    },
    [token],
  );

  const requestWithMeta = useCallback(
    <T,>(path: string, options: RequestInit = {}) => {
      if (!token) return Promise.reject(new Error("Not authenticated"));
      return apiWithMeta<T>(path, { ...options, token });
    },
    [token],
  );

  return { token, request, requestWithMeta, role: data?.user?.role, user: data?.user };
}

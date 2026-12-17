import { useQuery } from "@tanstack/react-query";
import { useApi } from "@/hooks/use-api";

export function useApiQuery<T>(
  key: readonly unknown[],
  path: string | null,
  options?: { enabled?: boolean; refetchInterval?: number | false; staleTime?: number },
) {
  const { request, token } = useApi();
  return useQuery({
    queryKey: key,
    enabled: Boolean(token) && Boolean(path) && (options?.enabled ?? true),
    refetchInterval: options?.refetchInterval,
    staleTime: options?.staleTime,
    queryFn: ({ signal }) => request<T>(path as string, { signal }),
  });
}

export function useApiMetaQuery<T>(
  key: readonly unknown[],
  path: string | null,
  options?: { enabled?: boolean; staleTime?: number; refetchInterval?: number | false; refetchOnWindowFocus?: boolean },
) {
  const { requestWithMeta, token } = useApi();
  return useQuery({
    queryKey: key,
    enabled: Boolean(token) && Boolean(path) && (options?.enabled ?? true),
    staleTime: options?.staleTime,
    refetchInterval: options?.refetchInterval,
    refetchOnWindowFocus: options?.refetchOnWindowFocus,
    queryFn: ({ signal }) => requestWithMeta<T>(path as string, { signal }),
  });
}

import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
      placeholderData: (previousData: unknown) => previousData,
    },
  },
});

export function invalidateTaskViews(client: QueryClient = queryClient) {
  return Promise.all([
    client.invalidateQueries({ queryKey: ["tasks"] }),
    client.invalidateQueries({ queryKey: ["dashboard"] }),
    client.invalidateQueries({ queryKey: ["projects"] }),
    client.invalidateQueries({ queryKey: ["project"] }),
    client.invalidateQueries({ queryKey: ["calendar"] }),
    client.invalidateQueries({ queryKey: ["reports"] }),
    client.invalidateQueries({ queryKey: ["activity"] }),
  ]);
}

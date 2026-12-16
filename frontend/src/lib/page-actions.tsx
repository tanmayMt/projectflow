import { createContext, useContext, useEffect, useState } from "react";

type PageActionsContextValue = {
  actions: React.ReactNode;
  setActions: (actions: React.ReactNode) => void;
};

const PageActionsContext = createContext<PageActionsContextValue | null>(null);

export function PageActionsProvider({ children }: { children: React.ReactNode }) {
  const [actions, setActions] = useState<React.ReactNode>(null);
  return <PageActionsContext.Provider value={{ actions, setActions }}>{children}</PageActionsContext.Provider>;
}

export function usePageActionsSlot() {
  const context = useContext(PageActionsContext);
  if (!context) throw new Error("usePageActionsSlot must be used within PageActionsProvider");
  return context;
}

export function usePageActions(actions: React.ReactNode, deps: React.DependencyList) {
  const { setActions } = usePageActionsSlot();
  useEffect(() => {
    setActions(actions);
    return () => setActions(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

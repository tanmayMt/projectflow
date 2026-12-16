import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { usePathname, useRouter } from "@/lib/router";
import { PageActionsProvider } from "@/lib/page-actions";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { logout } = useAuth();
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    const stored = localStorage.getItem("projectflow.sidebar-collapsed");
    if (stored === "1") return true;
    if (stored === "0") return false;
    return window.innerWidth < 1440;
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [navQuery, setNavQuery] = useState("");
  const mainRef = useRef<HTMLElement>(null);

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  function toggleSidebar() {
    setCollapsed((value) => {
      const next = !value;
      localStorage.setItem("projectflow.sidebar-collapsed", next ? "1" : "0");
      return next;
    });
  }

  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const key = `projectflow.scroll:${pathname}`;
    main.scrollTop = Number(sessionStorage.getItem(key) ?? 0);
    const onScroll = () => sessionStorage.setItem(key, String(main.scrollTop));
    main.addEventListener("scroll", onScroll, { passive: true });
    return () => main.removeEventListener("scroll", onScroll);
  }, [pathname]);

  const sidebar = (mobile: boolean) => (
    <Sidebar
      collapsed={mobile ? false : collapsed}
      onToggle={toggleSidebar}
      navQuery={navQuery}
      onNavQuery={setNavQuery}
      onNavigate={() => setMobileOpen(false)}
      onClose={mobile ? () => setMobileOpen(false) : undefined}
      onLogout={() => void handleLogout()}
    />
  );

  return (
    <PageActionsProvider>
      <div className="shell-glow flex h-screen overflow-hidden">
        <div className="hidden h-screen lg:block">{sidebar(false)}</div>
        {mobileOpen ? (
          <div className="fixed inset-0 z-40 lg:hidden">
            <button className="absolute inset-0 bg-[color-mix(in_srgb,var(--foreground)_30%,transparent)]" onClick={() => setMobileOpen(false)} aria-label="Close menu" />
            <div className="relative z-50 h-full w-[236px] max-w-[85vw] bg-background">{sidebar(true)}</div>
          </div>
        ) : null}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col p-2.5 lg:p-4 lg:pl-1">
          <Header onMenu={() => setMobileOpen(true)} onLogout={() => void handleLogout()} />
          <main ref={mainRef} className="workspace-panel min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-4 lg:p-6">
            {children}
          </main>
        </div>
      </div>
    </PageActionsProvider>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return <AppLayout>{children}</AppLayout>;
}

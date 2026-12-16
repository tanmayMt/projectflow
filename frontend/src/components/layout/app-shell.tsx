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
  const [collapsed, setCollapsed] = useState(() => typeof window !== "undefined" && window.innerWidth < 1440);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [navQuery, setNavQuery] = useState("");
  const mainRef = useRef<HTMLElement>(null);

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1439px)");
    const sync = () => setCollapsed(media.matches);
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const key = `projectflow.scroll:${pathname}`;
    main.scrollTop = Number(sessionStorage.getItem(key) ?? 0);
    const onScroll = () => sessionStorage.setItem(key, String(main.scrollTop));
    main.addEventListener("scroll", onScroll, { passive: true });
    return () => main.removeEventListener("scroll", onScroll);
  }, [pathname]);

  const sidebar = (
    <Sidebar
      collapsed={collapsed && !mobileOpen}
      onToggle={() => setCollapsed((value) => !value)}
      navQuery={navQuery}
      onNavQuery={setNavQuery}
      onNavigate={() => setMobileOpen(false)}
      onLogout={() => void handleLogout()}
    />
  );

  return (
    <PageActionsProvider>
      <div className="flex h-screen overflow-hidden bg-background">
        <div className="hidden h-screen lg:block">{sidebar}</div>
        {mobileOpen ? (
          <div className="fixed inset-0 z-40 lg:hidden">
            <button className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} aria-label="Close menu" />
            <div className="relative z-50 h-full w-60 max-w-[85vw]">{sidebar}</div>
          </div>
        ) : null}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <Header onMenu={() => setMobileOpen(true)} onLogout={() => void handleLogout()} />
          <main ref={mainRef} className="min-h-0 min-w-0 flex-1 overflow-y-auto p-4 lg:p-5 xl:p-6">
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

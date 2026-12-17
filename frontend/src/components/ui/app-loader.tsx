import { useEffect, useState } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";

const SLOW_AFTER_MS = 6000;

export function LoaderMark({ spinning }: { spinning: boolean }) {
  return (
    <div className="app-loader-orbit" aria-hidden="true">
      <svg className={spinning ? "app-loader-ring" : "app-loader-ring app-loader-ring-still"} viewBox="0 0 88 88">
        <circle className="app-loader-ring-track" cx="44" cy="44" r="42.75" />
        <circle className="app-loader-ring-arc" cx="44" cy="44" r="42.75" />
      </svg>
      <BrandLogo variant="mark" className="app-loader-symbol" />
    </div>
  );
}

export function AppLoader({
  message = "Loading your workspace...",
  error,
  onRetry,
}: {
  message?: string;
  error?: string | null;
  onRetry?: () => void;
}) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    document.getElementById("boot-loader")?.remove();
  }, []);

  useEffect(() => {
    if (error) {
      setSlow(false);
      return;
    }
    const timer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [error]);

  return (
    <div className="app-loader" role="status" aria-live="polite" aria-busy={!error}>
      <LoaderMark spinning={!error} />
      <p className="app-loader-name">ProjectFlow</p>
      {error ? (
        <div className="app-loader-error">
          <p>{error}</p>
          {onRetry ? (
            <Button type="button" onClick={onRetry}>
              Retry
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="app-loader-text">{slow ? "Still loading your workspace…" : message}</p>
      )}
    </div>
  );
}

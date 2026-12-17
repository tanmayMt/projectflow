import { LoaderMark } from "@/components/ui/app-loader";

export function ContentLoader({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="content-loader" role="status" aria-busy="true" aria-live="polite">
      <LoaderMark spinning />
      <p>{label}</p>
    </div>
  );
}

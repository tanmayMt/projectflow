export function ContentLoader({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="content-loader" aria-busy="true" aria-live="polite">
      <div className="app-loader-bar" aria-hidden="true">
        <span />
      </div>
      <p>{label}</p>
    </div>
  );
}

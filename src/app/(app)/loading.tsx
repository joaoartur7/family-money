export default function Loading() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Carregando">
      <div className="h-7 w-48 rounded-lg bg-surface-3" />
      <div className="mt-2 h-4 w-72 rounded-lg bg-surface-2" />
      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 rounded-2xl border border-border bg-surface" />
        ))}
      </div>
      <div className="mt-6 h-80 rounded-2xl border border-border bg-surface" />
    </div>
  );
}

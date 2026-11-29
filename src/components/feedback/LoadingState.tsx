interface LoadingStateProps {
  label?: string;
}

export function LoadingState({ label = 'Loading opportunities...' }: LoadingStateProps) {
  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="animate-pulse rounded-2xl border border-op-border bg-op-surface p-5"
          >
            <div className="h-4 w-28 rounded bg-op-elevated" />
            <div className="mt-4 h-5 w-3/4 rounded bg-op-elevated" />
            <div className="mt-2 h-4 w-1/2 rounded bg-op-elevated" />
            <div className="mt-6 flex gap-2">
              <div className="h-6 w-20 rounded-full bg-op-elevated" />
              <div className="h-6 w-24 rounded-full bg-op-elevated" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

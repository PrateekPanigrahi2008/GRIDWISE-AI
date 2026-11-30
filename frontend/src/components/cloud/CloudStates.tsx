import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "../ui/Button";

function Shimmer({ className }: { className?: string }) {
  return (
    <div className={"animate-pulse rounded-md bg-ink-750 " + (className ?? "")} />
  );
}

export function CloudSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Running the first cloud simulation…</span>

      <div className="surface p-5">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,300px)_1fr]">
          <div className="rounded-xl border border-line bg-ink-900 p-5">
            <Shimmer className="h-2.5 w-32" />
            <Shimmer className="mt-4 h-14 w-40" />
            <Shimmer className="mt-3 h-3 w-24" />
            <Shimmer className="mt-6 h-2.5 w-full" />
          </div>
          <div className="space-y-4">
            <Shimmer className="h-2 w-full" />
            <Shimmer className="h-2 w-4/5" />
            <div className="flex gap-2">
              {[0, 1, 2, 3, 4].map((i) => (
                <Shimmer key={i} className="h-7 w-20" />
              ))}
            </div>
            <Shimmer className="h-9 w-52" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="surface p-5">
            <Shimmer className="h-2.5 w-24" />
            <Shimmer className="mt-4 h-7 w-28" />
            <Shimmer className="mt-3 h-2.5 w-32" />
          </div>
        ))}
      </div>

      <div className="surface">
        <div className="border-b border-line-soft px-5 py-4">
          <Shimmer className="h-3 w-56" />
          <Shimmer className="mt-2 h-2.5 w-80" />
        </div>
        <div className="p-5">
          <Shimmer className="h-[380px] w-full" />
        </div>
      </div>
    </div>
  );
}

export function CloudError({
  error,
  onRetry,
  retrying,
}: {
  error: string;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <div className="surface flex flex-col items-center px-6 py-16 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-rose-400/30 bg-rose-400/10 text-rose-400">
        <AlertTriangle size={18} />
      </div>
      <h3 className="mt-4 text-base font-semibold text-text">
        Simulation request failed
      </h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted">
        <code className="font-mono text-xs text-text">
          POST /api/cloud-simulate
        </code>{" "}
        did not return a result. Confirm the FastAPI service is running on port
        8000, then retry.
      </p>
      <p className="mt-3 max-w-lg rounded-lg border border-line bg-ink-900 px-3 py-2 font-mono text-[11px] text-rose-400">
        {error}
      </p>
      <Button
        className="mt-5"
        variant="secondary"
        size="sm"
        onClick={onRetry}
        disabled={retrying}
        icon={<RefreshCw size={14} className={retrying ? "animate-spin" : ""} />}
      >
        {retrying ? "Retrying…" : "Retry simulation"}
      </Button>
    </div>
  );
}

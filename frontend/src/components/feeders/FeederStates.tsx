import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "../ui/Button";

function Shimmer({ className }: { className?: string }) {
  return (
    <div className={"animate-pulse rounded-md bg-ink-750 " + (className ?? "")} />
  );
}

export function FeederSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading feeder data…</span>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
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
          <Shimmer className="h-72 w-full" />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="surface p-5 lg:col-span-3">
          <Shimmer className="h-3 w-40" />
          <Shimmer className="mt-4 h-36 w-full" />
        </div>
        <div className="surface p-5 lg:col-span-2">
          <Shimmer className="h-3 w-32" />
          <Shimmer className="mt-4 h-36 w-full" />
        </div>
      </div>

      <div className="surface">
        <div className="border-b border-line-soft px-5 py-4">
          <Shimmer className="h-3 w-48" />
        </div>
        <div className="space-y-2 p-5">
          {[0, 1, 2, 3].map((i) => (
            <Shimmer key={i} className="h-9 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function FeederError({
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
        Could not load feeder data
      </h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted">
        The request to{" "}
        <code className="font-mono text-xs text-text">GET /api/feeders</code>{" "}
        failed. Confirm the FastAPI service is running on port 8000, then retry.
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
        {retrying ? "Retrying…" : "Retry request"}
      </Button>
    </div>
  );
}

/** Shown when the API succeeds but returns no feeder rows. */
export function FeederEmpty({ totalExpected }: { totalExpected: number }) {
  return (
    <div className="surface flex flex-col items-center px-6 py-16 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-line-strong bg-ink-750 text-muted">
        <AlertTriangle size={18} />
      </div>
      <h3 className="mt-4 text-base font-semibold text-text">
        No feeder data in this response
      </h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted">
        GET /api/feeders returned an empty snapshot
        {totalExpected > 0
          ? ` for a dataset that declares ${totalExpected} feeders`
          : ""}
        . This is a data-availability condition, not a request failure — nothing
        has been fabricated to fill the view.
      </p>
    </div>
  );
}

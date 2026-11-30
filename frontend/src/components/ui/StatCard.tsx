import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

interface StatCardProps {
  label: string;
  value: ReactNode;
  /** Secondary line under the value. */
  delta?: ReactNode;
  /** Icon rendered in the top-right. */
  icon?: ReactNode;
  /** Tint the value mint (for the headline metric). */
  accent?: boolean;
  className?: string;
}

export function StatCard({
  label,
  value,
  delta,
  icon,
  accent,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "surface group relative overflow-hidden p-5 transition-colors",
        "hover:border-line-strong",
        className,
      )}
    >
      {/* faint accent wash */}
      <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-mint-500/[0.06] blur-2xl transition-opacity group-hover:opacity-100 opacity-0" />
      <div className="flex items-start justify-between gap-3">
        <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-faint">
          {label}
        </span>
        {icon && <span className="text-faint">{icon}</span>}
      </div>
      <div
        className={cn(
          "mt-3 tabular text-2xl font-semibold tracking-tight",
          accent ? "text-mint-300" : "text-text",
        )}
      >
        {value}
      </div>
      {delta && <div className="mt-1.5 text-xs text-muted">{delta}</div>}
    </div>
  );
}

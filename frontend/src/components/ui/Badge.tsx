import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

interface BadgeProps {
  children: ReactNode;
  tone?: "mint" | "amber" | "rose" | "sky" | "neutral";
  dot?: boolean;
  className?: string;
}

const tones = {
  mint: "border-mint-500/30 bg-mint-500/10 text-mint-300",
  amber: "border-amber-400/30 bg-amber-400/10 text-amber-400",
  rose: "border-rose-400/30 bg-rose-400/10 text-rose-400",
  sky: "border-sky-400/30 bg-sky-400/10 text-sky-400",
  neutral: "border-line-strong bg-ink-750 text-muted",
};

const dotTones = {
  mint: "bg-mint-400",
  amber: "bg-amber-400",
  rose: "bg-rose-400",
  sky: "bg-sky-400",
  neutral: "bg-faint",
};

export function Badge({ children, tone = "neutral", dot, className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5",
        "text-[11px] font-medium uppercase tracking-wide",
        tones[tone],
        className,
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dotTones[tone])} />}
      {children}
    </span>
  );
}

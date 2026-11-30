import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../lib/utils";

interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Right-aligned slot in the header row (actions, badges). */
  action?: ReactNode;
  /** Remove inner padding when the body needs to bleed (tables/charts). */
  flush?: boolean;
  raised?: boolean;
  children?: ReactNode;
}

export function Card({
  title,
  subtitle,
  action,
  flush,
  raised,
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <section
      className={cn(raised ? "surface-raised" : "surface", "flex flex-col",
        className)}
      {...rest}
    >
      {(title || action) && (
        <header className="flex items-start justify-between gap-4 border-b border-line-soft px-5 py-4">
          <div className="min-w-0">
            {title && (
              <h3 className="text-sm font-semibold tracking-tight text-text">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={cn(flush ? "" : "p-5", "flex-1")}>{children}</div>
    </section>
  );
}

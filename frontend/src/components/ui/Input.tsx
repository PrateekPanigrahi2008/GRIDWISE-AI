import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "../../lib/utils";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  /** Leading adornment (icon). */
  icon?: ReactNode;
}

export function Input({ label, hint, icon, className, id, ...rest }: InputProps) {
  const inputId = id ?? rest.name ?? label?.toLowerCase().replace(/\s+/g, "-");
  return (
    <label htmlFor={inputId} className="block">
      {label && (
        <span className="mb-1.5 block text-xs font-medium text-muted">
          {label}
        </span>
      )}
      <span className="relative block">
        {icon && (
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-faint">
            {icon}
          </span>
        )}
        <input
          id={inputId}
          className={cn(
            "h-10 w-full rounded-xl border border-line bg-ink-900 px-3",
            "text-sm text-text placeholder:text-faint",
            "transition-colors focus:border-mint-500/60 focus:outline-none",
            "focus:ring-2 focus:ring-mint-500/20",
            icon ? "pl-9" : "",
            className,
          )}
          {...rest}
        />
      </span>
      {hint && <span className="mt-1 block text-[11px] text-faint">{hint}</span>}
    </label>
  );
}

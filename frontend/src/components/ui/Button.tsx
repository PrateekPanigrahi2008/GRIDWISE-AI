import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "../../lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

const variants: Record<Variant, string> = {
  primary:
    "bg-mint-500 text-ink-950 hover:bg-mint-400 active:bg-mint-600 " +
    "shadow-[0_6px_24px_-10px] shadow-mint-500/70 font-semibold",
  secondary:
    "border border-line-strong bg-ink-750 text-text hover:border-mint-500/50 " +
    "hover:text-mint-300",
  ghost: "text-muted hover:bg-ink-750 hover:text-text",
  danger:
    "border border-rose-400/40 bg-rose-400/10 text-rose-400 hover:bg-rose-400/20",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-xl",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  icon,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap",
        "transition-colors duration-150 select-none",
        "disabled:pointer-events-none disabled:opacity-45",
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

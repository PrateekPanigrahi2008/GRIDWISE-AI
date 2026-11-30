import type { ReactNode } from "react";
import { ArrowRight, Construction } from "lucide-react";

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && (
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-400">
            {eyebrow}
          </div>
        )}
        <h2 className="text-xl font-semibold tracking-tight text-text lg:text-2xl">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

interface EndpointChipProps {
  method: "GET" | "POST";
  path: string;
}

export function EndpointChip({ method, path }: EndpointChipProps) {
  return (
    <span className="inline-flex items-center gap-2 rounded-lg border border-line bg-ink-900 px-2.5 py-1 font-mono text-[11px]">
      <span
        className={
          method === "GET"
            ? "font-semibold text-sky-400"
            : "font-semibold text-mint-400"
        }
      >
        {method}
      </span>
      <span className="text-muted">{path}</span>
    </span>
  );
}

interface PlaceholderPanelProps {
  module: string;
  points: string[];
  endpoints: EndpointChipProps[];
}

/** Shared scaffold for feature pages awaiting Module 3.2 data wiring. */
export function PlaceholderPanel({ module, points, endpoints }: PlaceholderPanelProps) {
  return (
    <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
      <div className="surface-raised flex flex-col p-6">
        <div className="flex items-center gap-2 text-amber-400">
          <Construction size={16} />
          <span className="text-xs font-semibold uppercase tracking-wide">
            Scaffolded · {module}
          </span>
        </div>
        <h3 className="mt-3 text-base font-semibold text-text">
          This workspace is wired but not yet populated
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          The layout, navigation and design system are complete. Data-bound
          charts and controls for this page arrive in the next frontend module.
        </p>
        <ul className="mt-5 space-y-2.5">
          {points.map((p) => (
            <li key={p} className="flex items-start gap-2.5 text-sm text-muted">
              <ArrowRight size={14} className="mt-0.5 shrink-0 text-mint-400" />
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="surface flex flex-col p-6">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">
          Backend contract
        </span>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          Live FastAPI endpoints this page will consume:
        </p>
        <div className="mt-4 flex flex-col items-start gap-2">
          {endpoints.map((e) => (
            <EndpointChip key={e.method + e.path} {...e} />
          ))}
        </div>
        <div className="mt-auto pt-5">
          <div className="rounded-xl border border-dashed border-line-strong bg-ink-900/60 px-3 py-3 text-[11px] leading-relaxed text-faint">
            All values are outputs of a seeded synthetic simulation — labelled
            as simulated in every downstream view.
          </div>
        </div>
      </div>
    </div>
  );
}

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { StackedBar } from "@/components/ui/stacked-bar";
import { cn } from "@/lib/utils";
import { formatCount } from "./api";

/** Series colours in their fixed order (style.css); past six, rows fold into "Other". */
export const vizColor = (i: number) => (i < 6 ? `var(--viz-${i + 1})` : "var(--viz-other)");
export const OTHER_COLOR = "var(--viz-other)";

export function sharePct(part: number, total: number): string {
  if (!total || part <= 0) return "0%";
  const p = (part / total) * 100;
  if (p >= 99.95) return "100%";
  return `${p >= 10 ? p.toFixed(0) : p.toFixed(1)}%`;
}

/** A hairline card with a one-line header: title on the left, meta or an action on the right. */
export function Panel({
  title,
  meta,
  action,
  flush,
  className,
  children,
}: {
  title: string;
  meta?: ReactNode;
  action?: ReactNode;
  /** The body runs to the card's edges (tables). */
  flush?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("flex min-w-0 flex-col rounded-xl border bg-card", className)}>
      <header className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-0.5 px-3.5 py-1.5">
        <h2 id={id} className="min-w-0 text-sm font-medium">
          {title}
        </h2>
        {meta || action ? (
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-subtle-foreground tabular-nums">
            {meta}
            {action}
          </div>
        ) : null}
      </header>
      <div className={cn("min-w-0 flex-1", flush ? "pb-1" : "px-3.5 pb-3.5")}>{children}</div>
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-xs text-subtle-foreground">{children}</p>;
}

export type KpiCell = {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  onClick?: () => void;
};

/** Numbers in one hairline-divided strip, label above value above hint. */
export function KpiStrip({ cells, label, className }: { cells: KpiCell[]; label: string; className?: string }) {
  return (
    <section
      aria-label={label}
      className={cn(
        "grid gap-px overflow-hidden rounded-xl border bg-border [&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-span-1",
        className,
      )}
    >
      {cells.map((cell) => {
        const body = (
          <>
            <span className="block truncate text-xs text-muted-foreground">{cell.label}</span>
            <span className="mt-1 block truncate text-xl font-medium leading-7 tabular-nums">{cell.value}</span>
            {cell.hint ? <span className="block truncate text-2xs text-subtle-foreground tabular-nums">{cell.hint}</span> : null}
          </>
        );
        return cell.onClick ? (
          <button
            key={cell.label}
            onClick={cell.onClick}
            className="min-w-0 cursor-pointer bg-card px-3.5 py-2.5 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            {body}
          </button>
        ) : (
          <div key={cell.label} className="min-w-0 bg-card px-3.5 py-2.5">
            {body}
          </div>
        );
      })}
    </section>
  );
}

export type DistRow = {
  id: string;
  label: ReactNode;
  value: number;
  /** A fixed colour for rows whose colour means something (an outcome). */
  color?: string;
  /** Extra context after the label ("310 users"). */
  sub?: ReactNode;
  onSelect?: () => void;
  /** The accessible name of `onSelect`'s button when the label isn't plain text. */
  selectLabel?: string;
};

/**
 * A stacked share bar over ranked legend rows ("● App opened  1,642  28%"). Past six rows the rest
 * fold into "Other", so a colour never repeats.
 */
export function Distribution({ rows, empty = "No data in this period.", label }: { rows: DistRow[]; empty?: string; label?: string }) {
  const total = rows.reduce((n, r) => n + Math.max(0, r.value), 0);
  if (!rows.length || !total) return <Empty>{empty}</Empty>;
  const shown = rows.length > 6 ? rows.slice(0, 5) : rows;
  const rest = rows.length > 6 ? rows.slice(5) : [];
  const legend: DistRow[] = shown.map((r, i) => ({ ...r, color: r.color ?? vizColor(i) }));
  if (rest.length) {
    legend.push({
      id: "__other",
      label: `Other (${rest.length})`,
      value: rest.reduce((n, r) => n + r.value, 0),
      color: OTHER_COLOR,
    });
  }
  return (
    <div className="flex flex-col gap-2.5">
      <StackedBar
        className="h-2"
        label={label ?? legend.map((r) => `${typeof r.label === "string" ? r.label : r.id}: ${sharePct(r.value, total)}`).join(", ")}
        segments={legend.map((r) => ({ id: r.id, label: r.label, value: r.value, color: r.color }))}
      />
      <ul className="flex flex-col">
        {legend.map((r) => (
          <li key={r.id} className="flex h-6 items-center gap-2 text-xs">
            <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: r.color }} />
            <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
              {r.onSelect ? (
                <button
                  onClick={r.onSelect}
                  aria-label={r.selectLabel}
                  className="truncate text-left text-foreground underline-offset-2 outline-none hover:underline focus-visible:underline"
                >
                  {r.label}
                </button>
              ) : (
                <span className="truncate text-foreground">{r.label}</span>
              )}
              {r.sub ? <span className="shrink-0 truncate text-2xs text-subtle-foreground">{r.sub}</span> : null}
            </span>
            <span className="shrink-0 text-foreground tabular-nums">{formatCount(r.value)}</span>
            <span className="w-10 shrink-0 text-right text-subtle-foreground tabular-nums">{sharePct(r.value, total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A thin magnitude bar for a table cell. */
export function Meter({ value, max, color = vizColor(0), className }: { value: number; max: number; color?: string; className?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <span aria-hidden className={cn("block h-1 w-full overflow-hidden rounded-full bg-muted", className)}>
      <span className="block h-full rounded-full" style={{ width: `${value > 0 ? Math.max(2, pct) : 0}%`, backgroundColor: color }} />
    </span>
  );
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
export function shortDay(day: string): string {
  if (!ISO_DAY.test(day)) return day;
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
}

/** 0 and a round top for the y axis, so gridlines land on readable numbers. */
function niceMax(value: number): number {
  if (value <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(value));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * step >= value) return m * step;
  return 10 * step;
}

const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });

export type Series = { label: string; values: number[] };

/**
 * Daily bars, one chart per measure, sharing a crosshair: hovering or arrowing through one day
 * highlights it in every chart and shows all measures for it. One y scale per chart, never two.
 */
export function DailyBars({ days, charts, tooltipExtra }: { days: string[]; charts: (Series & { height: number })[]; tooltipExtra?: (i: number) => ReactNode }) {
  const [active, setActive] = useState<number | null>(null);
  const n = days.length;
  const move = (e: KeyboardEvent) => {
    if (!n) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const from = active ?? (e.key === "ArrowRight" ? -1 : n);
      setActive(Math.max(0, Math.min(n - 1, from + (e.key === "ArrowRight" ? 1 : -1))));
    } else if (e.key === "Escape") setActive(null);
  };
  const ticks = n <= 8 ? days.map((_, i) => i) : [0, Math.round((n - 1) / 4), Math.round((n - 1) / 2), Math.round((3 * (n - 1)) / 4), n - 1];

  return (
    <div
      tabIndex={0}
      onKeyDown={move}
      onBlur={() => setActive(null)}
      onMouseLeave={() => setActive(null)}
      aria-label={`${charts.map((c) => c.label).join(" and ")} by day. Use the arrow keys to read each day.`}
      className="relative rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex flex-col gap-3">
        {charts.map((chart, ci) => {
          const top = niceMax(Math.max(0, ...chart.values));
          return (
            <div key={chart.label}>
              <div className="grid grid-cols-[2.25rem_minmax(0,1fr)]">
                <div aria-hidden className="relative text-right text-2xs text-subtle-foreground tabular-nums" style={{ height: chart.height }}>
                  {[top, top / 2, 0].map((t, i) => (
                    <span key={i} className="absolute right-2 -translate-y-1/2" style={{ top: `${(i / 2) * 100}%` }}>
                      {compact.format(t)}
                    </span>
                  ))}
                </div>
                <div className="relative" style={{ height: chart.height }}>
                  {charts.length > 1 ? (
                    <span aria-hidden className="absolute left-1 top-0 z-[1] -translate-y-1/2 bg-card px-1 text-2xs text-subtle-foreground">
                      {chart.label}
                    </span>
                  ) : null}
                  {[0, 0.5, 1].map((f) => (
                    <div key={f} aria-hidden className={cn("absolute inset-x-0 border-t", f === 1 ? "border-border-strong" : "border-dashed")} style={{ top: `${f * 100}%` }} />
                  ))}
                  <div className="absolute inset-0 flex items-end gap-[3px]">
                    {chart.values.map((v, i) => (
                      <div
                        key={days[i]}
                        onMouseEnter={() => setActive(i)}
                        className={cn("flex h-full min-w-0 flex-1 items-end rounded-t-sm", active === i && "bg-accent")}
                      >
                        <div
                          className={cn(
                            "mx-auto w-full max-w-6 rounded-t-[3px] transition-opacity",
                            active !== null && active !== i && "opacity-40",
                          )}
                          style={{
                            height: `${v > 0 ? Math.max(1.5, (v / top) * 100) : 0}%`,
                            backgroundColor: vizColor(0),
                            opacity: ci === 0 ? undefined : active === null || active === i ? 0.55 : 0.25,
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div aria-hidden className="relative ml-9 mt-1.5 h-4 text-2xs text-subtle-foreground tabular-nums">
        {ticks.map((i) => (
          <span
            key={i}
            className={cn("absolute whitespace-nowrap", i === 0 ? "left-0" : i === n - 1 ? "right-0" : "-translate-x-1/2")}
            style={i === 0 || i === n - 1 ? undefined : { left: `${((i + 0.5) / n) * 100}%` }}
          >
            {shortDay(days[i]!)}
          </span>
        ))}
      </div>
      <span aria-live="polite" className="sr-only">
        {active !== null && days[active] ? `${shortDay(days[active])}: ${charts.map((c) => `${formatCount(c.values[active] ?? 0)} ${c.label.toLowerCase()}`).join(", ")}` : ""}
      </span>
      {active !== null && days[active] ? (
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-9 right-0">
          <div
            className="absolute top-0 z-10 min-w-36 rounded-lg border bg-popover px-2.5 py-2 text-xs shadow-popup"
            style={
              (active + 0.5) / n > 0.55
                ? { right: `calc(${(1 - active / n) * 100}% + 0.5rem)` }
                : { left: `calc(${((active + 1) / n) * 100}% + 0.5rem)` }
            }
          >
            <div className="mb-1 font-medium">{shortDay(days[active])}</div>
            {charts.map((c) => (
              <div key={c.label} className="flex justify-between gap-4 tabular-nums">
                <span className="text-muted-foreground">{c.label}</span>
                <span>{formatCount(c.values[active] ?? 0)}</span>
              </div>
            ))}
            {tooltipExtra?.(active)}
          </div>
        </div>
      ) : null}
    </div>
  );
}

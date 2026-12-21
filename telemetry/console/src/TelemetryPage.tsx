import type { ReactNode } from "react";
import { Icon } from "@/components/icon";
import { icons } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTab } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const PERIODS = [7, 30, 90];

/** The period picker and refresh that sit in the top bar for Overview and Events. */
export function PeriodToolbar({
  days,
  onDaysChange,
  busy,
  onRefresh,
}: {
  days: number;
  onDaysChange: (days: number) => void;
  busy: boolean;
  onRefresh: () => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Tabs value={String(days)} onValueChange={(value) => onDaysChange(Number(value))}>
        <TabsList size="sm" aria-label="Time period">
          {PERIODS.map((n) => (
            <TabsTab key={n} value={String(n)} aria-label={`Last ${n} days`}>
              {n}d
            </TabsTab>
          ))}
        </TabsList>
      </Tabs>
      <Button size="icon-xs" variant="ghost" disabled={busy} aria-label="Refresh" onClick={onRefresh}>
        <Icon icon={icons.reload} className={cn("size-3.5", busy && "motion-safe:animate-spin")} />
      </Button>
    </div>
  );
}

/** The frame Overview and Events share: load errors and the refresh announcement. */
export function TelemetryPage({
  refreshing,
  error,
  onRefresh,
  children,
}: {
  refreshing: boolean;
  error: string;
  onRefresh: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-2 text-sm text-destructive-foreground"
        >
          {error}
          <Button size="xs" variant="outline" onClick={onRefresh}>
            Retry
          </Button>
        </div>
      ) : null}
      {refreshing ? (
        <span role="status" className="sr-only">
          Refreshing telemetry…
        </span>
      ) : null}
      {children}
    </div>
  );
}

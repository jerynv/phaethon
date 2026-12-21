import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/icon";
import { icons } from "@/components/icons";
import { cn } from "@/lib/utils";
import {
  CATEGORY_LABELS,
  TELEMETRY_CATEGORIES,
  eventName,
  formatCount,
  formatDuration,
  formatPct,
  type EventFilters,
  type EventPage,
  type EventSummary,
  type Overview,
  type TelemetryCategory,
} from "./api";
import { DailyBars, Distribution, Empty, KpiStrip, Meter, Panel, sharePct, type DistRow, type KpiCell } from "./charts";
import { EventList } from "./EventList";
import { OverviewSkeleton, TableSkeleton } from "./Loading";

const RECENT_EVENTS = 8;

const OUTCOME_COLORS: Record<string, string> = {
  completed: "var(--success)",
  ok: "var(--success)",
  failed: "var(--destructive)",
  error: "var(--destructive)",
  cancelled: "var(--viz-other)",
  needs_duo: "var(--warning)",
  needs_signin: "var(--warning)",
};

const th = "h-8 px-3 text-left text-xs font-normal text-subtle-foreground whitespace-nowrap first:pl-3.5 last:pr-3.5";
const td = "h-8 px-3 whitespace-nowrap first:pl-3.5 last:pr-3.5";
const num = "text-right tabular-nums";

export function OverviewPage({
  busy,
  overview,
  events,
  selectedId,
  onOpenCategory,
  onFilterEvents,
  onOpenEvent,
  onViewAll,
}: {
  busy: boolean;
  overview: Overview | null;
  events: EventPage | null;
  selectedId: string | undefined;
  onOpenCategory: (category: TelemetryCategory) => void;
  onFilterEvents?: (filters: EventFilters) => void;
  onOpenEvent: (event: EventSummary) => void;
  onViewAll: () => void;
}) {
  const recent = events?.items.slice(0, RECENT_EVENTS) ?? [];

  return (
    <>
      {!overview && busy ? <OverviewSkeleton /> : null}
      {overview ? <OverviewBody overview={overview} onOpenCategory={onOpenCategory} onFilterEvents={onFilterEvents} /> : null}
      <section className="min-w-0" aria-busy={busy} aria-labelledby="recent-events">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 id="recent-events" className="text-sm font-medium">
            Recent events
          </h2>
          <Button size="xs" variant="ghost" onClick={onViewAll}>
            View all events
            <Icon icon={icons.chevronRight} className="size-3.5" />
          </Button>
        </div>
        {!events && busy ? <TableSkeleton /> : null}
        {events ? (
          <EventList items={recent} selectedId={selectedId} onOpen={onOpenEvent} showEmpty={!busy && !recent.length} filtered={false} />
        ) : null}
      </section>
    </>
  );
}

function OverviewBody({
  overview,
  onOpenCategory,
  onFilterEvents,
}: {
  overview: Overview;
  onOpenCategory: (category: TelemetryCategory) => void;
  onFilterEvents?: (filters: EventFilters) => void;
}) {
  const site = overview.site;
  const hasSite = Boolean(site && (site.pageViews > 0 || site.downloadClicks > 0));
  const filter = (next: EventFilters) => onFilterEvents?.(next);

  const categories: KpiCell[] = TELEMETRY_CATEGORIES.map((category) => ({
    label: CATEGORY_LABELS[category],
    value: formatCount(overview.totals[category] ?? 0),
    onClick: () => onOpenCategory(category),
  }));

  // Two wide panels over three narrow ones fill a six-column row on wide screens.
  const adoption = [
    { title: "Views opened", wide: true, rows: (overview.views ?? []).map((v) => ({ id: v.view, label: eventName(v.view), value: v.count })) },
    { title: "Product actions", wide: true, rows: (overview.actions ?? []).map((a) => ({ id: a.action, label: eventName(a.action), value: a.count })) },
    {
      title: "App versions",
      rows: (overview.versions ?? []).map((v) => ({ id: v.appVersion, label: v.appVersion, value: v.count, sub: v.cohorts ? `${formatCount(v.cohorts)} users` : undefined })),
    },
    {
      title: "Platforms",
      rows: (overview.platforms ?? []).map((p) => ({ id: p.platform, label: p.platform, value: p.count, sub: p.cohorts ? `${formatCount(p.cohorts)} users` : undefined })),
    },
    {
      title: "School profile",
      rows: (overview.schools ?? []).map((s) => ({
        id: s.school,
        label: eventName(s.school),
        value: s.count,
        sub: s.cohorts ? `${formatCount(s.cohorts)} users` : undefined,
        onSelect: s.school !== "other" && s.school !== "none" ? () => filter({ school: s.school }) : undefined,
      })),
    },
  ].filter((group) => group.rows.length);

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-12">
      <div className="grid min-w-0 gap-3 xl:col-span-12 2xl:grid-cols-[4fr_5fr]">
        <KpiStrip label="Events by category" cells={categories} className="grid-cols-2 sm:grid-cols-4" />
        {overview.engagement || hasSite ? <EngagementStrip eng={overview.engagement} site={site} /> : null}
      </div>

      <ActivityPanel overview={overview} className="xl:col-span-8" />
      <div className="grid min-w-0 gap-3 xl:col-span-4">
        <Panel title="Attempt outcomes" meta={`${formatCount(sum(overview.outcomes))} attempts`}>
          <Distribution
            empty="No attempts in this period."
            rows={overview.outcomes.map((o) => ({ id: o.outcome, label: eventName(o.outcome), value: o.count, color: OUTCOME_COLORS[o.outcome] }))}
          />
        </Panel>
        <Panel title="Events" meta={`${overview.events.length} types`}>
          <Distribution empty="No events in this period." rows={overview.events.map((e) => ({ id: e.event, label: eventName(e.event), value: e.count }))} />
        </Panel>
      </div>

      {overview.providers?.length || overview.models?.length ? (
        <>
          <ProviderTable rows={overview.providers ?? []} onFilterProvider={(provider) => filter({ provider })} className="xl:col-span-7" />
          <ModelTable rows={overview.models ?? []} className="xl:col-span-5" />
        </>
      ) : null}

      {overview.onboardingFunnel?.length ? <FunnelTable rows={overview.onboardingFunnel} className="self-start xl:col-span-7" /> : null}
      {overview.errors?.length || overview.integrations?.length ? (
        <div className={cn("grid min-w-0 content-start gap-3", overview.onboardingFunnel?.length ? "xl:col-span-5" : "xl:col-span-12 xl:grid-cols-2")}>
          <ErrorsPanel rows={overview.errors ?? []} onFilterError={(errorCode) => filter({ errorCode })} />
          <IntegrationsTable rows={overview.integrations ?? []} />
        </div>
      ) : null}

      {hasSite ? <SitePanel site={site!} className="xl:col-span-12" /> : null}

      {adoption.length ? (
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:col-span-12 xl:grid-cols-6 2xl:grid-cols-5">
          {adoption.map((group) => (
            <Panel
              key={group.title}
              title={group.title}
              meta={formatCount(group.rows.reduce((n, r) => n + r.value, 0))}
              className={cn(group.wide ? "xl:col-span-3" : "xl:col-span-2", "2xl:col-span-1")}
            >
              <Distribution rows={group.rows as DistRow[]} />
            </Panel>
          ))}
        </div>
      ) : null}
    </div>
  );
}

const sum = (rows: { count: number }[]) => rows.reduce((n, r) => n + r.count, 0);

function EngagementStrip({ eng, site }: { eng?: Overview["engagement"]; site?: Overview["site"] }) {
  const totalTurns = eng?.totalTurns ?? 0;
  const failedTurns = eng?.failedTurns ?? 0;
  const completedTurns = eng?.completedTurns;
  const reliabilityTotal = completedTurns !== undefined ? completedTurns + failedTurns : totalTurns;
  const succeededTurns = completedTurns !== undefined ? completedTurns : Math.max(0, totalTurns - failedTurns);
  const views = site?.pageViews ?? 0;
  const downloads = site?.downloadClicks ?? 0;
  const cells: KpiCell[] = [
    {
      label: "Active users",
      value: formatCount(eng?.activeCohorts ?? 0),
      hint: eng?.iuCohorts ? `${formatCount(eng.iuCohorts)} IU students` : `${formatCount(eng?.activeSessions ?? 0)} sessions`,
    },
    { label: "Sessions", value: formatCount(eng?.activeSessions ?? 0), hint: `${formatCount(totalTurns)} AI turns` },
    {
      label: "Turn reliability",
      value: reliabilityTotal ? formatPct(succeededTurns, reliabilityTotal) : "–",
      hint: `${formatCount(failedTurns)} failed · ${formatCount(eng?.fallbackTurns ?? 0)} fallbacks`,
    },
    { label: "App & RPC errors", value: formatCount(eng?.errorEvents ?? 0), hint: "Renderer, core & RPC" },
    {
      label: "Site → downloads",
      value: (
        <>
          {formatCount(downloads)}
          <span className="ml-1 text-xs font-normal text-subtle-foreground">/ {formatCount(views)}</span>
        </>
      ),
      hint: site?.iuPageViews ? `${formatPct(downloads, views)} · /iu ${formatPct(site.iuDownloadClicks, site.iuPageViews)}` : `${formatPct(downloads, views)} conversion`,
    },
  ];
  return <KpiStrip label="Engagement summary" cells={cells} className="grid-cols-2 sm:grid-cols-5" />;
}

function ActivityPanel({ overview, className }: { overview: Overview; className?: string }) {
  const points = overview.days;
  const total = sum(points);
  const peak = points.reduce<Overview["days"][number] | null>((best, p) => (!best || p.count > best.count ? p : best), null);
  const active = new Map((overview.dailyActive ?? []).map((d) => [d.day, d]));
  const hasActive = active.size > 0;
  return (
    <Panel
      title="Events per day"
      className={className}
      meta={
        points.length ? (
          <>
            <span>
              <span className="text-foreground">{formatCount(total)}</span> total
            </span>
            <span>
              <span className="text-foreground">{formatCount(Math.round(total / points.length))}</span> / day
            </span>
            {peak ? (
              <span className="hidden sm:inline">
                peak <span className="text-foreground">{formatCount(peak.count)}</span>
              </span>
            ) : null}
          </>
        ) : null
      }
    >
      {points.length ? (
        <DailyBars
          days={points.map((p) => p.day)}
          charts={[
            { label: "Events", values: points.map((p) => p.count), height: hasActive ? 190 : 250 },
            ...(hasActive ? [{ label: "Active users", values: points.map((p) => active.get(p.day)?.cohorts ?? 0), height: 56 }] : []),
          ]}
          tooltipExtra={
            hasActive
              ? (i) => {
                  const d = active.get(points[i]!.day);
                  return d ? (
                    <>
                      <div className="flex justify-between gap-4 tabular-nums">
                        <span className="text-muted-foreground">Sessions</span>
                        <span>{formatCount(d.sessions)}</span>
                      </div>
                      <div className="flex justify-between gap-4 tabular-nums">
                        <span className="text-muted-foreground">AI turns</span>
                        <span>{formatCount(d.turns)}</span>
                      </div>
                    </>
                  ) : null;
                }
              : undefined
          }
        />
      ) : (
        <Empty>No events in this period.</Empty>
      )}
    </Panel>
  );
}

function successTone(ok: number, denom: number) {
  if (!denom) return "text-subtle-foreground";
  const rate = ok / denom;
  return rate >= 0.95 ? "text-success-foreground" : rate >= 0.85 ? "text-warning-foreground" : "text-destructive-foreground";
}

function ProviderTable({
  rows,
  onFilterProvider,
  className,
}: {
  rows: NonNullable<Overview["providers"]>;
  onFilterProvider: (provider: string) => void;
  className?: string;
}) {
  const maxTurns = Math.max(1, ...rows.map((r) => r.turns));
  const total = rows.reduce((n, r) => n + r.turns, 0);
  return (
    <Panel title="AI providers" meta={`${formatCount(total)} turns`} flush className={className}>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b">
              <tr>
                <th className={th}>Provider</th>
                <th className={cn(th, "w-[28%]")}>Turns</th>
                <th className={cn(th, num)}>Success</th>
                <th className={cn(th, num)}>Failed</th>
                <th className={cn(th, num)}>Fallbacks</th>
                <th className={cn(th, num)}>Avg latency</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => {
                const denom = r.completed !== undefined ? r.completed + r.failed : r.turns;
                const ok = r.completed !== undefined ? r.completed : Math.max(0, r.turns - r.failed);
                return (
                  <tr key={r.provider} className="hover:bg-accent/60">
                    <td className={td}>
                      <button className="font-medium underline-offset-2 outline-none hover:underline focus-visible:underline" onClick={() => onFilterProvider(r.provider)}>
                        {eventName(r.provider)}
                      </button>
                    </td>
                    <td className={td}>
                      <span className="flex items-center gap-2">
                        <span className="w-10 shrink-0 text-right tabular-nums">{formatCount(r.turns)}</span>
                        <Meter value={r.turns} max={maxTurns} className="min-w-12" />
                        <span className="w-9 shrink-0 text-right text-subtle-foreground tabular-nums">{sharePct(r.turns, total)}</span>
                      </span>
                    </td>
                    <td className={cn(td, num, successTone(ok, denom))}>{denom ? formatPct(ok, denom) : "–"}</td>
                    <td className={cn(td, num, r.failed ? "" : "text-subtle-foreground")}>{formatCount(r.failed)}</td>
                    <td className={cn(td, num, "text-muted-foreground")}>{formatCount(r.fallbacks)}</td>
                    <td className={cn(td, num, "text-muted-foreground")}>{formatDuration(r.avgDurationMs)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No provider turns in this period.</Empty>
      )}
    </Panel>
  );
}

function ModelTable({ rows, className }: { rows: NonNullable<Overview["models"]>; className?: string }) {
  return (
    <Panel title="Top models" meta={`${rows.length} models`} flush className={className}>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b">
              <tr>
                <th className={th}>Model</th>
                <th className={th}>Provider</th>
                <th className={cn(th, num)}>Turns</th>
                <th className={cn(th, num)}>Fail rate</th>
                <th className={cn(th, num)}>Avg latency</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={`${r.provider}:${r.model}`} className="hover:bg-accent/60">
                  <td className={cn(td, "max-w-52 truncate font-mono text-[11px]")} title={r.model}>
                    {r.model}
                  </td>
                  <td className={cn(td, "text-muted-foreground")}>{eventName(r.provider)}</td>
                  <td className={cn(td, num)}>{formatCount(r.turns)}</td>
                  <td className={cn(td, num, r.failed ? successTone(r.turns - r.failed, r.turns) : "text-subtle-foreground")}>{sharePct(r.failed, r.turns)}</td>
                  <td className={cn(td, num, "text-muted-foreground")}>{formatDuration(r.avgDurationMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No model-level data in this period.</Empty>
      )}
    </Panel>
  );
}

function FunnelTable({ rows, className }: { rows: NonNullable<Overview["onboardingFunnel"]>; className?: string }) {
  return (
    <Panel title="Onboarding & IU conversion funnel" meta={`${formatCount(rows[0]?.viewed ?? 0)} started`} flush className={className}>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="border-b">
            <tr>
              <th className={th}>Step</th>
              <th className={cn(th, num)}>Viewed</th>
              <th className={cn(th, num)}>Done</th>
              <th className={cn(th, num)}>Skipped</th>
              <th className={cn(th, num)}>IU</th>
              <th className={cn(th, "w-[34%]")}>Completion</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row) => (
              <tr key={row.step} className="hover:bg-accent/60">
                <td className={cn(td, "font-medium")}>{eventName(row.step)}</td>
                <td className={cn(td, num)}>{formatCount(row.viewed)}</td>
                <td className={cn(td, num)}>{formatCount(row.completed)}</td>
                <td className={cn(td, num, row.skipped ? "" : "text-subtle-foreground")}>{formatCount(row.skipped)}</td>
                <td className={cn(td, num, row.iuCompleted ? "" : "text-subtle-foreground")}>{row.iuCompleted ? formatCount(row.iuCompleted) : "–"}</td>
                <td className={td}>
                  <span className="flex items-center gap-2">
                    <Meter value={row.completed} max={row.viewed} className="h-1.5" />
                    <span className="w-9 shrink-0 text-right tabular-nums">{row.viewed > 0 ? formatPct(row.completed, row.viewed) : "–"}</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function ErrorsPanel({ rows, onFilterError }: { rows: NonNullable<Overview["errors"]>; onFilterError: (errorCode: string) => void }) {
  const total = rows.reduce((n, r) => n + r.count, 0);
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <Panel title="Errors & diagnostics" meta={`${formatCount(total)} errors`} flush>
      {rows.length ? (
        <ul className="divide-y border-t text-xs">
          {rows.map((r) => (
            <li key={`${r.errorCode}:${r.source}`} className="flex h-8 items-center gap-3 px-3.5 hover:bg-accent/60">
              <span className="flex min-w-0 flex-1 items-baseline gap-2">
                <button
                  className="truncate font-mono text-[11px] font-medium text-destructive-foreground underline-offset-2 outline-none hover:underline focus-visible:underline"
                  onClick={() => onFilterError(r.errorCode)}
                >
                  {r.errorCode}
                </button>
                <span className="truncate text-subtle-foreground">{eventName(r.source)}</span>
              </span>
              <Meter value={r.count} max={max} color="var(--destructive)" className="w-16 shrink-0" />
              <span className="w-8 shrink-0 text-right tabular-nums">{formatCount(r.count)}</span>
              <span className="w-9 shrink-0 text-right text-subtle-foreground tabular-nums">{sharePct(r.count, total)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No errors logged in this period.</Empty>
      )}
    </Panel>
  );
}

function outcomeBadge(outcome: string) {
  const variant = outcome === "needs_duo" || outcome === "needs_signin" ? "warning" : outcome === "failed" ? "error" : outcome === "completed" ? "success" : "secondary";
  return (
    <Badge size="sm" variant={variant}>
      {eventName(outcome)}
    </Badge>
  );
}

function IntegrationsTable({ rows }: { rows: NonNullable<Overview["integrations"]> }) {
  return (
    <Panel title="Integrations & Canvas auto-sync" meta={`${formatCount(sum(rows))} runs`} flush>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b">
              <tr>
                <th className={th}>Integration</th>
                <th className={th}>Target</th>
                <th className={th}>Outcome</th>
                <th className={cn(th, num)}>Runs</th>
                <th className={cn(th, num)}>Avg</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={`${r.kind}:${r.target}:${r.outcome}`} className="hover:bg-accent/60">
                  <td className={cn(td, "font-medium")}>{eventName(r.kind)}</td>
                  <td className={cn(td, "text-muted-foreground")}>{r.target}</td>
                  <td className={td}>{outcomeBadge(r.outcome)}</td>
                  <td className={cn(td, num)}>{formatCount(r.count)}</td>
                  <td className={cn(td, num, "text-muted-foreground")}>{r.avgDurationMs > 0 ? formatDuration(r.avgDurationMs) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No integration events in this period.</Empty>
      )}
    </Panel>
  );
}

function SitePanel({ site, className }: { site: NonNullable<Overview["site"]>; className?: string }) {
  const maxViews = Math.max(1, ...site.byPath.map((r) => r.views));
  return (
    <Panel
      title="Marketing website & /iu funnel"
      className={className}
      meta={
        <>
          <span>
            <span className="text-foreground">{formatCount(site.pageViews)}</span> views
          </span>
          <span>
            <span className="text-foreground">{formatCount(site.uniqueSessions)}</span> sessions
          </span>
          <span>
            <span className="text-foreground">{formatCount(site.downloadClicks)}</span> downloads
          </span>
        </>
      }
    >
      <div className="grid gap-x-6 gap-y-4 lg:grid-cols-3">
        <div className="min-w-0">
          <h3 className="mb-1.5 text-xs text-subtle-foreground">Traffic by route</h3>
          <table className="w-full text-xs">
            <thead className="sr-only">
              <tr>
                <th>Route</th>
                <th>Views</th>
                <th>Download clicks</th>
                <th>Conversion</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {site.byPath.map((row) => (
                <tr key={row.path}>
                  <td className="h-8 pr-3 font-mono text-[11px] font-medium">{row.path}</td>
                  <td className="h-8 w-full pr-3">
                    <span className="flex items-center gap-2">
                      <Meter value={row.views} max={maxViews} />
                      <span className="shrink-0 tabular-nums">{formatCount(row.views)}</span>
                    </span>
                  </td>
                  <td className="h-8 whitespace-nowrap pr-3 text-right tabular-nums text-muted-foreground">{formatCount(row.clicks)} clicks</td>
                  <td className="h-8 whitespace-nowrap text-right tabular-nums">{formatPct(row.clicks, row.views)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="min-w-0">
          <h3 className="mb-2 text-xs text-subtle-foreground">Installer clicks</h3>
          <Distribution
            empty="No installer clicks yet."
            rows={site.byTarget.map((row) => ({ id: `${row.target}:${row.platform}`, label: <span className="font-mono text-[11px]">{row.target}</span>, value: row.count }))}
          />
        </div>
        <div className="min-w-0">
          <h3 className="mb-2 text-xs text-subtle-foreground">Top referrers</h3>
          <Distribution empty="Direct traffic only." rows={site.referrers.map((row) => ({ id: row.host, label: row.host, value: row.count }))} />
        </div>
      </div>
    </Panel>
  );
}

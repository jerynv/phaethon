import { Icon } from "@/components/icon";
import { icons } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { Tabs, TabsList, TabsTab } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  CATEGORY_LABELS,
  TELEMETRY_CATEGORIES,
  eventName,
  formatCount,
  type EventFilters,
  type EventPage,
  type EventSummary,
  type Overview,
  type TelemetryCategory,
} from "./api";
import { EventDetail } from "./EventDetail";
import { EventList } from "./EventList";
import { TableSkeleton } from "./Loading";

const CATEGORY_TABS = [{ value: "all", label: "All" }, ...TELEMETRY_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))];

const matches = (event: EventSummary, search: string) =>
  [
    event.event,
    event.platform,
    event.appVersion,
    event.provider,
    event.model,
    event.errorCode,
    event.school,
    event.actionName,
    event.stepName,
    event.stepStatus,
    event.integrationKind,
    event.target,
    event.outcome,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(search.toLowerCase());

export function EventsPage({
  busy,
  events,
  totals,
  category,
  onCategoryChange,
  filters,
  onClearFilter,
  onViewSession,
  search,
  onSearchChange,
  selected,
  onSelect,
  loadingMore,
  onLoadMore,
  exporting,
  onExport,
  onExpired,
}: {
  busy: boolean;
  events: EventPage | null;
  /** Category counts for the period, shown on the tabs while no other filter narrows the list. */
  totals?: Overview["totals"];
  category: TelemetryCategory | "";
  onCategoryChange: (category: TelemetryCategory | "") => void;
  filters: EventFilters;
  onClearFilter: (key: keyof EventFilters | "all") => void;
  onViewSession: (sessionId: string) => void;
  search: string;
  onSearchChange: (search: string) => void;
  selected: EventSummary | null;
  onSelect: (event: EventSummary | null) => void;
  loadingMore: boolean;
  onLoadMore: () => void;
  exporting: boolean;
  onExport: () => void;
  onExpired: () => void;
}) {
  const visible = events?.items.filter((event) => matches(event, search)) ?? [];
  const activeChips: Array<{ key: keyof EventFilters; label: string }> = [];
  if (filters.provider) activeChips.push({ key: "provider", label: `Provider: ${eventName(filters.provider)}` });
  if (filters.errorCode) activeChips.push({ key: "errorCode", label: `Error: ${filters.errorCode}` });
  if (filters.school) activeChips.push({ key: "school", label: `School: ${filters.school.toUpperCase()}` });
  if (filters.sessionId) activeChips.push({ key: "sessionId", label: `Session: ${filters.sessionId.slice(0, 8)}` });

  const countFor = (value: string) => {
    if (!totals || activeChips.length) return null;
    const n = value === "all" ? TELEMETRY_CATEGORIES.reduce((sum, c) => sum + (totals[c] ?? 0), 0) : (totals[value as TelemetryCategory] ?? 0);
    return formatCount(n);
  };

  return (
    <div className={cn("grid min-w-0 items-start gap-3", selected && "xl:grid-cols-[minmax(0,1fr)_minmax(22rem,28rem)]")}>
      <section className="min-w-0" aria-busy={busy} aria-label="Shared events">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <Tabs value={category || "all"} onValueChange={(value) => onCategoryChange(value === "all" ? "" : (value as TelemetryCategory))}>
            <TabsList size="sm" aria-label="Event category" className="max-w-full overflow-x-auto">
              {CATEGORY_TABS.map((tab) => {
                const count = countFor(tab.value);
                return (
                  <TabsTab key={tab.value} value={tab.value}>
                    {tab.label}
                    {count !== null ? <span className="font-normal text-subtle-foreground tabular-nums">{count}</span> : null}
                  </TabsTab>
                );
              })}
            </TabsList>
          </Tabs>
          <SearchField
            aria-label="Filter loaded events"
            placeholder="Search loaded events"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            onClear={() => onSearchChange("")}
            className="w-full sm:w-60"
          />
          {activeChips.map((chip) => (
            <Button key={chip.key} size="xs" variant="secondary" onClick={() => onClearFilter(chip.key)}>
              {chip.label} ×
            </Button>
          ))}
          <div className="ml-auto flex items-center gap-2">
            {events ? (
              <span className="text-xs text-subtle-foreground tabular-nums">
                {search ? `${formatCount(visible.length)} of ` : ""}
                {formatCount(events.items.length)} loaded{events.nextCursor ? "+" : ""}
              </span>
            ) : null}
            <Button size="xs" variant="outline" pending={exporting} disabled={exporting || !events} onClick={onExport}>
              <Icon icon={icons.download} className="size-3.5" />
              Export NDJSON
            </Button>
          </div>
        </div>
        {!events && busy ? <TableSkeleton /> : null}
        {events ? (
          <>
            <EventList
              items={visible}
              selectedId={selected?.id}
              onOpen={onSelect}
              showEmpty={!busy && !visible.length}
              filtered={search !== "" || activeChips.length > 0}
            />
            {events.nextCursor ? (
              <div className="mt-2 flex justify-center">
                <Button size="xs" variant="outline" pending={loadingMore} disabled={loadingMore} onClick={onLoadMore}>
                  Load more
                </Button>
              </div>
            ) : null}
          </>
        ) : null}
      </section>
      {selected ? (
        <EventDetail
          key={selected.id}
          item={selected}
          onClose={() => onSelect(null)}
          onExpired={onExpired}
          onViewSession={onViewSession}
        />
      ) : null}
    </div>
  );
}

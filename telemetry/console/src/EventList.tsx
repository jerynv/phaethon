import { Icon } from "@/components/icon";
import { icons } from "@/components/icons";
import { CATEGORY_LABELS, eventName, formatDate, formatDuration, type EventSummary } from "./api";

const COLUMNS = ["Event", "Category", "Received", "Version", "Platform"];

function shortTime(value: string): string {
  const date = new Date(value);
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay
    ? date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function eventContextTags(event: EventSummary): string[] {
  const tags: string[] = [];
  if (event.provider) tags.push(event.provider);
  if (event.model) tags.push(event.model);
  if (event.actionName && event.actionName !== event.event) tags.push(eventName(event.actionName));
  if (event.stepName) tags.push(`${eventName(event.stepName)} (${event.stepStatus ?? "seen"})`);
  if (event.integrationKind) tags.push(`${eventName(event.integrationKind)}: ${event.target ?? "unknown"}`);
  else if (event.target && event.target !== event.provider) tags.push(event.target);
  if (event.outcome) tags.push(eventName(event.outcome));
  if (event.errorCode) tags.push(event.errorCode);
  if (event.isFallback) tags.push("fallback");
  if (event.school && event.school !== "none") tags.push(event.school.toUpperCase());
  if (typeof event.durationMs === "number" && event.durationMs > 0) tags.push(formatDuration(event.durationMs));
  return tags.slice(0, 4);
}

/** Events as a table from the `sm` breakpoint up, and as a list of cards below it. */
export function EventList({
  items,
  selectedId,
  onOpen,
  showEmpty,
  filtered,
}: {
  items: EventSummary[];
  selectedId: string | undefined;
  onOpen: (event: EventSummary) => void;
  showEmpty: boolean;
  /** Whether a search narrowed the list, which changes what an empty list means. */
  filtered: boolean;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="hidden w-full text-left text-xs sm:table">
        <caption className="sr-only">Shared telemetry events</caption>
        <thead className="border-b text-subtle-foreground">
          <tr>
            {COLUMNS.map((heading) => (
              <th scope="col" key={heading} className="h-8 whitespace-nowrap px-3 font-normal first:pl-3.5 last:pr-3.5">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {items.map((event) => {
            const tags = eventContextTags(event);
            return (
              // The row is a larger mouse target for its button, which keyboard and screen-reader users reach.
              <tr
                key={event.id}
                onClick={(e) => {
                  if (!(e.target as HTMLElement).closest("button")) onOpen(event);
                }}
                className={selectedId === event.id ? "cursor-pointer bg-row-selected" : "cursor-pointer hover:bg-accent/60"}
              >
                <td className="w-full max-w-0 py-1.5 pl-3.5 pr-3">
                  <div className="flex min-w-0 items-center gap-1.5 overflow-hidden">
                    <button
                      className="mr-0.5 shrink-0 text-left text-[13px] font-medium outline-none hover:underline focus-visible:underline underline-offset-2"
                      onClick={() => onOpen(event)}
                    >
                      {eventName(event.event)}
                    </button>
                    {tags.map((tag, i) => (
                      <span
                        key={`${i}-${tag}`}
                        title={tag}
                        className="min-w-0 max-w-40 shrink truncate rounded-sm bg-muted px-1.5 py-px text-2xs text-muted-foreground"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="whitespace-nowrap px-3 text-muted-foreground">{CATEGORY_LABELS[event.category]}</td>
                <td className="whitespace-nowrap px-3 text-muted-foreground tabular-nums" title={formatDate(event.receivedAt)}>
                  <time dateTime={event.receivedAt}>{shortTime(event.receivedAt)}</time>
                </td>
                <td className="px-3 font-mono text-[11px] text-muted-foreground">{event.appVersion}</td>
                <td className="pl-3 pr-3.5 text-muted-foreground">{event.platform}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <ul className="divide-y sm:hidden" aria-label="Shared telemetry events">
        {items.map((event) => {
          const tags = eventContextTags(event);
          return (
            <li key={event.id}>
              <button
                onClick={() => onOpen(event)}
                className="flex w-full cursor-pointer flex-col gap-1.5 px-3.5 py-2.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <span className="flex w-full items-center justify-between gap-3">
                  <span className="text-sm font-medium">{eventName(event.event)}</span>
                  <span className="text-xs text-muted-foreground">{CATEGORY_LABELS[event.category]}</span>
                </span>
                {tags.length ? (
                  <span className="flex flex-wrap gap-1.5">
                    {tags.map((tag, i) => (
                      <span key={`${i}-${tag}`} className="rounded-sm bg-muted px-1.5 py-px text-2xs text-muted-foreground">
                        {tag}
                      </span>
                    ))}
                  </span>
                ) : null}
                <span className="text-xs text-muted-foreground">
                  {formatDate(event.receivedAt)} · {event.platform} · {event.appVersion}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {showEmpty ? <EmptyEvents filtered={filtered} /> : null}
    </div>
  );
}

function EmptyEvents({ filtered }: { filtered: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
      <Icon icon={icons.fileText} className="size-6 text-muted-foreground/60" />
      <p className="text-sm">
        {filtered ? "No loaded events match this filter." : "No shared events in this period."}
      </p>
      <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
        {filtered
          ? "Try a different event name, version, or platform."
          : "Events appear here after someone saves their privacy choices and shares activity."}
      </p>
    </div>
  );
}

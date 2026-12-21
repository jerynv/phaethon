import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { icons } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  errorMessage,
  eventName,
  formatCount,
  formatDate,
  formatDuration,
  request,
  SessionExpired,
  type Detail,
  type EventSummary,
} from "./api";

export function EventDetail({
  item,
  onClose,
  onExpired,
  onViewSession,
}: {
  item: EventSummary;
  onClose: () => void;
  onExpired: () => void;
  onViewSession?: (sessionId: string) => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "nearest" });
  }, [item.id]);

  useEffect(() => {
    const controller = new AbortController();
    request<Detail>(`/events/${encodeURIComponent(item.id)}`, { signal: controller.signal })
      .then(setDetail)
      .catch((e) => {
        if (controller.signal.aborted) return;
        if (e instanceof SessionExpired) onExpired();
        else setError(errorMessage(e, "Couldn’t load telemetry. Try again."));
      });
    return () => controller.abort();
  }, [item.id, onExpired]);

  const sessionId = detail?.payload.sessionId ?? item.sessionId;

  return (
    <section
      ref={panel}
      tabIndex={-1}
      className="min-w-0 scroll-mt-3 overflow-hidden rounded-xl border bg-card outline-none focus-visible:ring-2 focus-visible:ring-ring xl:sticky xl:top-0 xl:flex xl:max-h-[calc(100svh-5.25rem)] xl:flex-col"
      aria-label="Event detail"
    >
      <div className="flex shrink-0 items-start justify-between gap-3 border-b px-3.5 py-2.5">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-medium">{eventName(item.event)}</h2>
          <p className="mt-0.5 text-2xs text-subtle-foreground tabular-nums">
            {formatDate(item.receivedAt)} · {item.platform} · {item.appVersion}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {sessionId && onViewSession ? (
            <Button variant="outline" size="xs" onClick={() => onViewSession(sessionId)}>
              View session
            </Button>
          ) : null}
          <Button variant="ghost" size="icon-xs" aria-label="Close" onClick={onClose}>
            <Icon icon={icons.close} className="size-3.5" />
          </Button>
        </div>
      </div>
      {error ? (
        <p role="alert" className="px-3.5 py-3 text-sm text-destructive-foreground">
          {error}
        </p>
      ) : detail ? (
        <DetailBody detail={detail} />
      ) : (
        <div role="status" aria-label="Loading event" className="space-y-3 p-3.5">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      )}
    </section>
  );
}

const SKIP_KEYS = new Set(["messages", "text"]);

function formatField(key: string, value: unknown): string {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    if (key.endsWith("Ms")) return formatDuration(value);
    return formatCount(value);
  }
  if (typeof value === "string") {
    if (key === "model") return value;
    return value;
  }
  return JSON.stringify(value);
}

function DetailBody({ detail }: { detail: Detail }) {
  const { messages, text, ...rest } = detail.payload.data;
  const fields = Object.entries(rest).filter(([k, v]) => !SKIP_KEYS.has(k) && v !== undefined && v !== null);
  return (
    <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-3.5 py-3">
      <p className="flex items-start gap-1.5 text-2xs text-subtle-foreground">
        <Icon icon={icons.check} className="mt-px size-3 shrink-0 text-success-foreground" />
        <span>
          Signature verified ({detail.verification}). Self-signed events verify payload integrity; they don’t attest the app or the report’s accuracy.
        </span>
      </p>
      {fields.length ? (
        <dl className="divide-y rounded-lg border text-xs">
          {fields.map(([key, value]) => (
            <div key={key} className="flex min-h-7 items-center justify-between gap-4 px-2.5 py-1">
              <dt className="shrink-0 text-muted-foreground">
                {eventName(key.replace(/Ms$/, "").replace(/[A-Z]/g, (m) => ` ${m.toLowerCase()}`))}
              </dt>
              <dd className="min-w-0 truncate text-right font-mono text-[11px] text-foreground" title={String(value)}>
                {formatField(key, value)}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {messages?.map((message, i) => (
        <div key={i} className="rounded-lg border bg-well px-3 py-2">
          <h3 className="mb-1 text-2xs font-medium capitalize text-subtle-foreground">{message.role}</h3>
          <p className="whitespace-pre-wrap break-words text-[13px]">{message.text}</p>
        </div>
      ))}
      {text ? <p className="whitespace-pre-wrap break-words text-[13px]">{text}</p> : null}
      <details>
        <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">Raw record</summary>
        <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-well p-2.5 font-mono text-[11px] leading-4">
          {JSON.stringify(detail, null, 2)}
        </pre>
      </details>
    </div>
  );
}

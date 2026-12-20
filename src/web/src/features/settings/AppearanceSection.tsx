import { useRef, useState } from "react";
import { FieldError, cleanMessage } from "@/components/errors";
import { Icon, type IconData } from "@/components/icon";
import { icons } from "@/components/icons";
import { type ThemeChoice, useTheme } from "@/app/theme";
import { useZoom } from "@/app/zoom";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "@/components/ui/select";
import { modKey } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { ZOOM_STEPS } from "#shared/zoom";
import { Row, SettingsGroup } from "./ui";

/**
 * Settings › Appearance: System, Light or Dark as three choices, each with a
 * small wireframe of the app, and (in the desktop app) the text size.
 */

const CHOICES: { id: ThemeChoice; label: string; icon: IconData }[] = [
  { id: "system", label: "System", icon: icons.system },
  { id: "light", label: "Light", icon: icons.light },
  { id: "dark", label: "Dark", icon: icons.dark },
];

/** A tiny app drawn with the real tokens (`.light` / `.dark` scope them): sidebar rows, a message, prose lines, a composer. */
function Wire({ dark }: { dark: boolean }) {
  return (
    <div className={cn("flex h-full w-full bg-canvas p-1.5", dark ? "dark" : "light")}>
      <div className="flex flex-1 overflow-hidden rounded-md border bg-background">
        <div className="flex w-1/3 flex-col gap-1 border-r p-1.5 pt-3">
          {["w-3/4", "w-1/2", "w-4/5", "w-2/5"].map((w, i) => (
            <span key={w} className={cn("h-1 rounded-full", w, i === 0 ? "bg-subtle-foreground" : "bg-row-selected")} />
          ))}
        </div>
        <div className="flex flex-1 flex-col gap-1 p-1.5 pt-3">
          <span className="ml-auto h-2 w-2/5 rounded-xs bg-message" />
          {["w-11/12", "w-3/4", "w-3/5"].map((w) => (
            <span key={w} className={cn("h-1 rounded-full bg-row-selected", w)} />
          ))}
          <span className="mt-auto h-2.5 rounded-xs border border-input bg-card" />
        </div>
      </div>
    </div>
  );
}

function Preview({ choice }: { choice: ThemeChoice }) {
  if (choice !== "system") return <Wire dark={choice === "dark"} />;
  return (
    <div className="relative h-full w-full">
      <Wire dark={false} />
      <div className="absolute inset-0 [clip-path:inset(0_0_0_50%)]">
        <Wire dark />
      </div>
    </div>
  );
}

const percent = (factor: number) => `${Math.round(factor * 100)}%`;

/** The window's zoom: the same setting ⌘− / ⌘+ / ⌘0 change, kept by the desktop shell. */
function TextSize() {
  const factor = useZoom((s) => s.factor);
  const set = useZoom((s) => s.set);
  const mod = modKey().cap;
  return (
    <SettingsGroup note={`${mod}− and ${mod}+ change it too, and ${mod}0 resets it.`}>
      <Row label="Text size">
        <Select value={String(factor)} onValueChange={(v) => v != null && set(Number(v))}>
          <SelectTrigger size="sm" aria-label="Text size" className="w-32">
            <SelectValue>{(v: string | null) => (v ? percent(Number(v)) : "")}</SelectValue>
          </SelectTrigger>
          <SelectPopup>
            {ZOOM_STEPS.map((f) => (
              <SelectItem key={f} value={String(f)}>
                {percent(f)}
              </SelectItem>
            ))}
          </SelectPopup>
        </Select>
      </Row>
    </SettingsGroup>
  );
}

export function AppearanceSection() {
  const zoomable = useZoom((s) => s.available);
  return (
    <>
      <ThemeChoices />
      {zoomable ? <TextSize /> : null}
    </>
  );
}

function ThemeChoices() {
  const choice = useTheme((s) => s.choice);
  const set = useTheme((s) => s.set);
  const [error, setError] = useState<string | null>(null);
  const radios = useRef<(HTMLButtonElement | null)[]>([]);
  const pick = (c: ThemeChoice) => {
    setError(null);
    void set(c).catch((e) => setError(`Couldn’t save the theme: ${cleanMessage(e)}`));
  };
  return (
    <SettingsGroup label="Theme">
      <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2 p-3">
        {CHOICES.map((c, idx) => {
          const on = c.id === choice;
          return (
            <button
              key={c.id}
              ref={(el) => {
                radios.current[idx] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => pick(c.id)}
              onKeyDown={(e) => {
                const delta = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
                if (!delta) return;
                e.preventDefault();
                const next = (idx + delta + CHOICES.length) % CHOICES.length;
                pick(CHOICES[next]!.id);
                radios.current[next]?.focus();
              }}
              className={cn(
                "group flex flex-col overflow-hidden rounded-lg border bg-card text-left outline-none transition-[border-color,box-shadow] duration-150 focus-visible:ring-2 focus-visible:ring-ring",
                on ? "border-primary ring-1 ring-primary" : "hover:border-border-strong",
              )}
            >
              <span aria-hidden="true" className="block aspect-[16/9] w-full overflow-hidden">
                <Preview choice={c.id} />
              </span>
              <span className="flex h-8 items-center gap-2 border-t bg-well px-2.5 text-sm">
                <Icon icon={c.icon} className={cn("size-4", on ? "text-primary" : "text-muted-foreground")} />
                <span className="flex-1">{c.label}</span>
                <span
                  aria-hidden="true"
                  className={cn("flex size-4 items-center justify-center rounded-full border transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card")}
                >
                  {on ? <Icon icon={icons.check} className="size-3" /> : null}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {error ? (
        <div className="px-3 py-2">
          <FieldError>{error}</FieldError>
        </div>
      ) : null}
    </SettingsGroup>
  );
}

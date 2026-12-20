import { create } from "zustand";
import { snapZoom } from "#shared/zoom";

/**
 * The window's zoom (Settings › Appearance › Text size, ⌘− / ⌘+ / ⌘0). The
 * desktop shell owns and saves it; the page mirrors it as `--zoom` on <html>
 * so the title bar can leave the traffic lights the same room on screen at
 * any zoom (--traffic-light-inset in index.css). Outside the desktop app
 * there is none: the browser zooms on its own.
 */

type Zoom = { available: boolean; factor: number; set(factor: number): void };

const bridge = () => (typeof window === "undefined" ? undefined : window.phaethonDesktop?.zoom);

function mirror(factor: number) {
  document.documentElement.style.setProperty("--zoom", String(factor));
}

export const useZoom = create<Zoom>(() => ({
  available: Boolean(bridge()),
  factor: snapZoom(bridge()?.factor() ?? 1),
  set(factor) {
    bridge()?.set(factor);
  },
}));

/** Mirrors the zoom from the first paint on, and every change after. */
export function watchZoom() {
  const zoom = bridge();
  if (!zoom) return;
  mirror(useZoom.getState().factor);
  zoom.subscribe((value) => {
    const factor = snapZoom(value);
    mirror(factor);
    useZoom.setState({ factor });
  });
}

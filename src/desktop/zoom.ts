import { app, type BrowserWindow } from "electron";
import fs from "node:fs";
import path from "node:path";
import { snapZoom } from "../shared/zoom.ts";

/**
 * The main window's zoom, kept in Electron's profile folder beside the window's
 * size (Chromium forgets it on quit). Main owns it: the View menu's ⌘− / ⌘+ /
 * ⌘0 and Settings › Appearance both change it here, so it is saved whichever
 * way it changed, and the traffic lights move with the title bar.
 */

function file(): string {
  return path.join(app.getPath("userData"), "zoom.json");
}

let current: number | undefined;

/** The zoom the window shows: the saved one until something changes it. */
export function currentZoom(): number {
  if (current === undefined) {
    try {
      current = snapZoom((JSON.parse(fs.readFileSync(file(), "utf8")) as { factor?: unknown })?.factor);
    } catch {
      current = 1;
    }
  }
  return current;
}

function saveZoom(factor: number): void {
  try {
    fs.mkdirSync(path.dirname(file()), { recursive: true });
    fs.writeFileSync(file(), JSON.stringify({ factor }));
  } catch {
    // The window opens at 100 % next time.
  }
}

/**
 * Where macOS's traffic lights go at `factor`: 17 px from the left edge, as
 * macOS places them in a toolbar window, and centred on the title bar's line
 * (--titlebar-line in src/web/src/index.css, 24 CSS px down the bar, so 24 ×
 * factor on screen). The buttons are 14 px across. The web side leaves room
 * for them in screen pixels (--traffic-light-inset), so they never cover the
 * wordmark.
 */
export function trafficLights(factor: number): { x: number; y: number } {
  return { x: 17, y: Math.round(24 * factor - 7) };
}

/**
 * Shows `factor` (by default the current zoom) in the window and tells its
 * page; a new factor is kept for next time.
 */
export function applyZoom(window: BrowserWindow, factor = currentZoom()): void {
  const f = snapZoom(factor);
  if (f !== currentZoom()) {
    current = f;
    saveZoom(f);
  }
  if (window.isDestroyed()) return;
  window.webContents.setZoomFactor(f);
  if (process.platform === "darwin") window.setWindowButtonPosition(trafficLights(f));
  window.webContents.send("phaethon:zoom", f);
}

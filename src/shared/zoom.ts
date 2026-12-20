/**
 * The interface's zoom (⌘− / ⌘+ / ⌘0, and Settings › Appearance › Text size):
 * the factors it steps through, as Chrome's presets from 67 % to 200 %. The
 * title bar stays usable across the range; the traffic lights fit even at the
 * smallest.
 */
export const ZOOM_STEPS = [0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2] as const;

/** The step closest to `factor` (1 for anything that isn't a positive number). */
export function snapZoom(factor: unknown): number {
  if (typeof factor !== "number" || !Number.isFinite(factor) || factor <= 0) return 1;
  let best: number = ZOOM_STEPS[0];
  for (const step of ZOOM_STEPS) if (Math.abs(step - factor) < Math.abs(best - factor)) best = step;
  return best;
}

/** One step larger (`1`), smaller (`-1`) or back to 100 % (`0`), stopping at either end. */
export function stepZoom(factor: number, direction: -1 | 0 | 1): number {
  if (direction === 0) return 1;
  const at = ZOOM_STEPS.indexOf(snapZoom(factor) as (typeof ZOOM_STEPS)[number]);
  return ZOOM_STEPS[Math.min(ZOOM_STEPS.length - 1, Math.max(0, at + direction))]!;
}

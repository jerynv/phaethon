import { describe, expect, it } from "vitest";
import { snapZoom, stepZoom, ZOOM_STEPS } from "./zoom.ts";

describe("zoom steps", () => {
  it("snaps a stored or reported factor to the nearest step, and anything else to 100%", () => {
    expect(snapZoom(0.6699999)).toBe(0.67);
    expect(snapZoom(1.3)).toBe(1.25);
    expect(snapZoom(9)).toBe(2);
    for (const bad of [0, -1, Number.NaN, "1.5", null, undefined]) expect(snapZoom(bad)).toBe(1);
  });

  it("steps one preset at a time, stops at either end, and resets to 100%", () => {
    expect(stepZoom(1, -1)).toBe(0.9);
    expect(stepZoom(1, 1)).toBe(1.1);
    expect(stepZoom(ZOOM_STEPS[0], -1)).toBe(ZOOM_STEPS[0]);
    expect(stepZoom(2, 1)).toBe(2);
    expect(stepZoom(1.75, 0)).toBe(1);
  });
});

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, type ElectronApplication, type Page } from "@playwright/test";
import { launchElectron } from "./electron";

/**
 * The window's zoom in the desktop app: View › Zoom Out (⌘−) is saved and
 * comes back after a restart, Settings › Appearance › Text size shows and
 * changes the same value, and on macOS the title bar keeps the wordmark
 * clear of the traffic lights at every zoom.
 */

const root = path.resolve(import.meta.dirname, "..");

async function launch(home: string): Promise<{ app: ElectronApplication; page: Page }> {
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await launchElectron({
    args: [...(process.platform === "linux" ? ["--no-sandbox", "--disable-gpu"] : []), root, `--user-data-dir=${path.join(home, "profile")}`],
    env: {
      ...env,
      PHAETHON_HOME: home,
      PHAETHON_APP_DATA: path.join(home, "appdata"),
      PHAETHON_TEST: "1",
      PHAETHON_KEYRING: "memory",
      PHAETHON_CLAUDE_BIN: path.join(home, "no-claude"),
      PHAETHON_CODEX_BIN: path.join(home, "no-codex"),
      PHAETHON_GEMINI_BIN: path.join(home, "no-gemini"),
    },
  });
  const page = await app.firstWindow();
  await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isVisible()), { timeout: 20_000 }).toBe(true);
  return { app, page };
}

const menu = (app: ElectronApplication, id: "zoom-in" | "zoom-out" | "zoom-reset") =>
  app.evaluate(({ BrowserWindow, Menu }, id) => {
    const item = Menu.getApplicationMenu()?.getMenuItemById(id);
    if (!item) throw new Error(`no menu item ${id}`);
    item.click(undefined, BrowserWindow.getAllWindows()[0]);
  }, id);

/** What main saved, from its profile folder (the test's own, from --user-data-dir). */
async function saved(app: ElectronApplication) {
  const dir = await app.evaluate(({ app }) => app.getPath("userData"));
  return JSON.parse(fs.readFileSync(path.join(dir, "zoom.json"), "utf8"));
}

const factor = (app: ElectronApplication) => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.getZoomFactor());

/** On macOS: the traffic lights' right edge and the wordmark's left edge, in screen pixels from the window's left. */
async function titleBar(app: ElectronApplication, page: Page) {
  const lights = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.getWindowButtonPosition());
  const mark = await page.locator('[data-slot="titlebar-lead"]').evaluate((el) => (el.firstElementChild as HTMLElement).getBoundingClientRect().left);
  return { lightsEnd: lights!.x + 54, lightsMid: lights!.y + 7, mark: mark * (await factor(app)) };
}

test("the zoom is saved, shown in Settings, and keeps the title bar clear of the traffic lights", async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "phaethon-zoom-e2e-"));
  fs.mkdirSync(path.join(home, "appdata"), { recursive: true });
  fs.writeFileSync(path.join(home, "appdata", "telemetry-consent.json"), JSON.stringify({ v: 1, configured: true, usage: false, diagnostics: false, reports: false, traces: false }));
  let app: ElectronApplication | undefined;
  try {
    ({ app } = await launch(home));
    let page = await app.firstWindow();
    await page.evaluate(() => localStorage.setItem("phaethon.onboarded", "1"));
    await page.reload();
    await expect(page.locator('[data-slot="titlebar-lead"]')).toBeVisible({ timeout: 20_000 });

    for (const step of ["zoom-out", "zoom-out"] as const) await menu(app, step);
    await expect.poll(() => factor(app!)).toBeCloseTo(0.8);
    await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue("--zoom"))).toBe("0.8");
    expect(await saved(app)).toEqual({ factor: 0.8 });
    if (process.platform === "darwin") {
      const bar = await titleBar(app, page);
      expect(bar.mark - bar.lightsEnd).toBeGreaterThanOrEqual(13);
      // Centred on the bar's line, 24 CSS px down.
      expect(Math.abs(bar.lightsMid - 24 * 0.8)).toBeLessThanOrEqual(1);
    }

    await app.close();
    ({ app, page } = await launch(home));
    await expect(page.locator('[data-slot="titlebar-lead"]')).toBeVisible({ timeout: 20_000 });
    expect(await factor(app)).toBeCloseTo(0.8);
    await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue("--zoom"))).toBe("0.8");

    await expect(async () => {
      if (await page.locator('[data-slot="settings-title"]').isHidden()) await page.keyboard.press("ControlOrMeta+Comma");
      await expect(page.getByRole("navigation", { name: "Settings" })).toBeVisible({ timeout: 3000 });
    }).toPass({ timeout: 20_000 });
    await page.getByRole("navigation", { name: "Settings" }).getByRole("button", { name: "Appearance" }).click();
    const size = page.getByRole("combobox", { name: "Text size" });
    await expect(size).toHaveText("80%");
    await size.click();
    await page.getByRole("option", { name: "150%" }).click();
    await expect.poll(() => factor(app!)).toBeCloseTo(1.5);
    await expect.poll(() => saved(app!)).toEqual({ factor: 1.5 });
    if (process.platform === "darwin") {
      await page.keyboard.press("Escape");
      const bar = await titleBar(app, page);
      expect(bar.mark - bar.lightsEnd).toBeGreaterThanOrEqual(13);
    }

    await menu(app, "zoom-reset");
    await expect.poll(() => factor(app!)).toBe(1);
  } finally {
    await app?.close();
    fs.rmSync(home, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
  }
});

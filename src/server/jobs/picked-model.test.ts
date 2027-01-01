import fs from "node:fs";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { call, tempHome } from "../../../tests/harness.ts";
import { askPicked } from "../agent/picked.ts";
import { fakeBin, FakeLog } from "../cli/__tests__/helpers.ts";
import { toolHost } from "../cli/phaethon-tools.ts";
import { resetMemoryKeychain } from "../core/secrets.ts";
import { save, userMessage } from "../core/thread.ts";
import { ensureVault, spaceDir, vaultRoot } from "../core/vault.ts";
import { fakeServer, openaiReply } from "../providers/testing.ts";
import { updateSettings } from "../settings/settings.ts";
import { effectivePick } from "../threads/pick.ts";
import { loadConversationIn, toUi } from "../threads/store.ts";
import { REVIEW, reviewConversations, runSchedule, scheduleJobs } from "./builtin.ts";
import { addSchedule } from "./schedules.ts";
import "./commands.ts";
import "../agent/commands.ts";
import "../fullaccess/commands.ts";
import "../threads/commands.ts";

/** Background work answers with the model the person picked, whichever provider or coding agent that is, and never asks for another one's key. */

const env = tempHome("phaethon-picked-");
beforeAll(() => ensureVault());
afterAll(() => env.cleanup());

const CLIS = ["claude", "codex", "gemini"] as const;
let servers: { close: () => Promise<void> }[] = [];
let n = 0;

beforeEach(() => {
  resetMemoryKeychain();
  updateSettings({ backend: "phaethon", provider: null, model: null, lastModel: null, providerModels: {}, providerUrls: {}, autoFallback: true });
  fs.rmSync(path.join(vaultRoot(), ".phaethon", "schedules.json"), { force: true });
});
afterEach(async () => {
  for (const s of servers.splice(0)) await s.close();
  for (const k of ["FAKE_DIR", "FAKE_LOGGED_IN", ...CLIS.map((c) => `PHAETHON_${c.toUpperCase()}_BIN`)]) delete process.env[k];
});

function agent(cli: (typeof CLIS)[number]): FakeLog {
  const log = new FakeLog(path.join(env.home, `log-${n++}`));
  fs.mkdirSync(log.dir, { recursive: true });
  process.env.FAKE_DIR = log.dir;
  process.env[`PHAETHON_${cli.toUpperCase()}_BIN`] = fakeBin(path.join(env.home, `bin-${cli}`), cli);
  return log;
}

async function ownServer(reply: string) {
  const srv = await fakeServer([openaiReply(reply)]);
  servers.push(srv);
  updateSettings({ provider: "custom", providerModels: { custom: "my-model" }, providerUrls: { custom: srv.url } });
  return srv;
}

const schedule = () => addSchedule({ space: "work", title: "Morning summary", prompt: "Summarize my mail", when: "daily 09:00" }, "user");
const ready = () => scheduleJobs()[0]!.ready();

describe("schedules", () => {
  it.each(CLIS)("run on %s when that is what's picked, with no API key anywhere", async (cli) => {
    const log = agent(cli);
    updateSettings({ lastModel: { backend: `${cli}-cli`, model: null, effort: null } });
    const s = schedule();
    expect(ready()).toEqual({ ok: true });
    const r = await runSchedule(s);
    expect(log.runs()).toBeGreaterThan(0);
    const ui = toUi(loadConversationIn(spaceDir("work"), r.thread));
    expect(ui.map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(ui[0]!.text).toBe("Summarize my mail");
    expect(ui[1]!.text).not.toBe("");
    // Carrying the conversation on stays with the same agent.
    expect(effectivePick("work", r.thread)).toEqual({ pick: { backend: `${cli}-cli`, model: null, effort: null }, saved: true });
  });

  it("uses the vault's coding agent when no chat has picked a model", async () => {
    const log = agent("gemini");
    updateSettings({ backend: "gemini-cli" });
    const s = schedule();
    expect(ready()).toEqual({ ok: true });
    await runSchedule(s);
    expect(log.runs()).toBeGreaterThan(0);
  });

  it("stay walled in a space with full access", async () => {
    const log = agent("claude");
    updateSettings({ lastModel: { backend: "claude-cli", model: null, effort: null } });
    await call("full_access_set", { id: "work", on: true });
    try {
      await runSchedule(schedule());
    } finally {
      await call("full_access_set", { id: "work", on: false });
    }
    expect(log.args(1)).not.toContain("--dangerously-skip-permissions");
    expect(log.flag(1, "--tools")).toBe("Read,Grep,Glob");
  });

  it("run on any API provider, keyless ones included", async () => {
    const srv = await ownServer("Nothing urgent.");
    const s = schedule();
    expect(ready()).toEqual({ ok: true });
    await runSchedule(s);
    expect(srv.seen[0]!.json.model).toBe("my-model");
  });

  it("say what the picked one needs, and name no provider when none is picked", () => {
    schedule();
    expect(ready()).toEqual({ ok: false, reason: "No model is set up yet. Choose one in Settings › AI & Models." });
    updateSettings({ lastModel: { backend: "phaethon", model: "openai:gpt-5.5", effort: null } });
    expect(ready()).toEqual({ ok: false, reason: "Add your OpenAI API key in Settings to start." });
  });
});

describe("the tools of an unattended coding agent", () => {
  it("leave out what a scheduled run may not do, and refuse it if asked anyway", async () => {
    const ctx = { space: "work", thread: "1", signal: new AbortController().signal, onRecord: () => {} };
    expect(toolHost(ctx).defs.map((d) => d.name)).toContain("schedule_task");
    const away = toolHost({ ...ctx, unattended: true });
    expect(away.defs.map((d) => d.name)).not.toContain("schedule_task");
    expect((await away.call("schedule_task", { title: "x", prompt: "y", when: "daily 09:00" })).isError).toBe(true);
  });
});

describe("one-off questions", () => {
  it("go to the coding agent that's picked", async () => {
    const log = agent("claude");
    updateSettings({ lastModel: { backend: "claude-cli", model: null, effort: null } });
    expect(await askPicked({ space: "work", system: "Be brief.", user: "Hi" })).not.toBe("");
    expect(log.runs()).toBe(1);
  });

  it("go to the conversation's own model before the last one picked", async () => {
    const srv = await ownServer("From my server.");
    save("work", "7000", [userMessage("hello")]);
    await call("thread_model_set", { space: "work", thread: "7000", pick: { backend: "phaethon", model: "custom:my-model", effort: null } });
    updateSettings({ lastModel: { backend: "codex-cli", model: null, effort: null } });
    expect(await askPicked({ space: "work", thread: "7000", system: "s", user: "u" })).toBe("From my server.");
    expect(srv.seen).toHaveLength(1);
  });

  it("the daily memory review is one of them", async () => {
    const log = agent("claude");
    updateSettings({ lastModel: { backend: "claude-cli", model: null, effort: null } });
    save("work", "7100", [{ ...userMessage("My interview is on Friday"), at: Date.now() }, { role: "assistant", content: [{ type: "text", text: "Good luck." }], at: Date.now() }]);
    expect(REVIEW.ready()).toEqual({ ok: true });
    expect(await reviewConversations(new AbortController().signal, Date.now() - 60_000)).toMatch(/^Read \d+ conversation/);
    expect(log.runs()).toBeGreaterThan(0);
  });
});

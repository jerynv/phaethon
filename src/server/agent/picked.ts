import type { AgentEvent } from "../../shared/agent.ts";
import type { Channel } from "../rpc/channel.ts";
import { messageOf, Refusal } from "../rpc/registry.ts";
import type { Run } from "../core/runs.ts";
import { spaceDir } from "../core/vault.ts";
import { CLI, cliOfBackend } from "../cli/cli.ts";
import { binary, requireHome, selected } from "../cli/instances.ts";
import { runCliTurnBody } from "../cli/turn.ts";
import { cliDirs } from "../grants/grants.ts";
import { fullyVisibleCourseDirs } from "../lms/access.ts";
import { forSpace, providerFor } from "../providers/build.ts";
import { completeText } from "../providers/complete.ts";
import { parseRef } from "../providers/presets.ts";
import type { Effort, Provider } from "../providers/types.ts";
import { modelForSpace } from "../study/model.ts";
import { effectivePick, type ModelPick } from "../threads/pick.ts";
import { workingDirFor } from "../workspace/workspace.ts";
import { runOwnTurn } from "./loop.ts";

/**
 * Work Phaethon does without a composer in front of it (schedules, the daily
 * memory review, reviewing an email), answered by whatever the person picked:
 * an API provider, a model on this computer or a coding agent. Nothing here
 * names a provider or falls back to one.
 */

function ownProvider(space: string, pick: ModelPick): Provider {
  const ref = pick.model ? parseRef(pick.model) : undefined;
  return ref ? providerFor(ref) : forSpace(space);
}

/** Whether what a new chat in `space` would answer with is set up, and if not, what it needs. Whether a coding agent is signed in shows only when it runs. */
export function pickedReady(space: string): { ok: true } | { ok: false; reason: string } {
  try {
    const { pick } = effectivePick(space);
    const cli = cliOfBackend(pick.backend);
    if (!cli) ownProvider(space, pick);
    else if (!binary(cli, requireHome(selected(cli)))) return { ok: false, reason: CLI[cli].missing };
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: messageOf(e) };
  }
}

export type UnattendedTurn = { space: string; thread: string; prompt: string; pick: ModelPick; events: Channel<AgentEvent>; run: Run };

/**
 * One turn with nobody watching, in a conversation the caller has claimed.
 * Nothing can be approved, so it only reads and drafts, with a coding agent
 * too: full access given to the space is for conversations, not for this.
 */
export async function runUnattendedTurn({ space, thread, prompt, pick, events, run }: UnattendedTurn): Promise<void> {
  const cli = cliOfBackend(pick.backend);
  if (!cli) {
    await runOwnTurn({ space, thread, provider: ownProvider(space, pick), events, run, mode: { kind: "prompt", prompt, attachments: [] }, effort: pick.effort, unattended: true });
    return;
  }
  await runCliTurnBody(
    {
      cli,
      space,
      thread,
      spaceDir: spaceDir(space),
      workingDir: workingDirFor(space),
      prompt,
      attachments: [],
      configDir: requireHome(selected(cli)),
      addDirs: [...cliDirs(space), ...fullyVisibleCourseDirs(space)],
      model: pick.model,
      reasoning: pick.effort,
      fullAccess: false,
      unattended: true,
    },
    events,
    run,
  );
}

export type Question = {
  space: string;
  /** The conversation the question is about: its own model answers (else a new chat's). */
  thread?: string;
  system: string;
  user: string;
  /** For Phaethon's own providers; a coding agent answers at its default effort and length. */
  effort?: Effort;
  maxTokens?: number;
  signal?: AbortSignal;
};

/** One question with no tools, asked of the model picked for the conversation or space. Rejects with a message for the person. */
export async function askPicked(q: Question): Promise<string> {
  const { pick } = effectivePick(q.space, q.thread);
  if (pick.backend === "phaethon") {
    const reply = await completeText({
      space: q.space,
      ...(q.thread ? { thread: q.thread } : {}),
      ...(pick.model ? { model: pick.model } : {}),
      system: q.system,
      messages: [{ role: "user", content: q.user }],
      effort: q.effort,
      maxTokens: q.maxTokens,
      signal: q.signal,
    });
    return reply.text;
  }
  try {
    return await modelForSpace(q.space, q.signal, { ...pick, effort: null }).complete(q.system, q.user);
  } catch (e) {
    // The coding agents' one-shot calls reject with the message itself.
    throw e instanceof Error ? e : new Refusal(String(e));
  }
}

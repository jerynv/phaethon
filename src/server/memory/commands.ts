import { commands, messageOf, Refusal } from "../rpc/registry.ts";
import { turnKey, whileIdle } from "../core/runs.ts";
import { threadArg } from "../threads/args.ts";
import { spaceDir } from "../core/vault.ts";
import { askPicked } from "../agent/picked.ts";
import { clearIn, forgetIn, forgetPreviewIn } from "./memory.ts";

commands({
  thread_clear: (args: { space: string; thread?: string; id?: string }) => {
    const { space } = args;
    const dir = spaceDir(space);
    const id = threadArg(args);
    return whileIdle(turnKey(space, id), (run) =>
      clearIn(dir, id, (system, ask) => askPicked({ space, thread: id, system, user: ask, signal: run.abort.signal })),
    );
  },

  thread_forget_preview: (args: { space: string; thread?: string; id?: string }) => {
    const dir = spaceDir(args.space);
    const id = threadArg(args);
    try {
      return forgetPreviewIn(dir, id);
    } catch (e) {
      throw new Refusal(`That conversation couldn’t be read: ${messageOf(e)}`);
    }
  },

  thread_forget: (args: { space: string; thread?: string; id?: string }) => {
    const dir = spaceDir(args.space);
    const id = threadArg(args);
    return whileIdle(turnKey(args.space, id), () => forgetIn(dir, id));
  },
});

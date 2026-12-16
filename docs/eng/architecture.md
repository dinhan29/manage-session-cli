# Architecture and roadmap

## Code layout (planned)

```
src/
  index.ts        # command definitions (commander)
  ui.ts           # select / confirm, shared by all agents
  types.ts        # Project, Session, AgentAdapter
  trash-ui.ts     # interactive msc trash: project -> backup -> restore / delete permanently
  i18n.ts         # t(key, params), current language
  language.ts     # first-run language choice, `msc language`, read/write ~/.msc/config.json
  locales/        # en.ts (source), vi.ts (must have every key, typecheck enforces it)
  trash.ts        # backup / restore / delete on expiry (shared by all agents)
  agents/
    index.ts      # adapter registry
    claude.ts     # Claude adapter
test/             # runs on a fake folder, never touches the real ~/.claude
docs/
```

Adding a new agent = one new file in `agents/` + registering it. UI, commands and backup stay unchanged.

```ts
interface AgentAdapter {
  name: string;
  listProjects(): Promise<Project[]>;                   // msc projects
  listSessions(projectId: string): Promise<Session[]>;  // msc sessions
  planDelete(sessionId: string): Promise<DeletePlan>;   // the session + its existing files/folders (for dry-run, backup, delete)
}
```

An adapter only **lists** the files belonging to a session. Moving them to backup or deleting is done by `trash.ts`.

## Safety

1. Always show the list to be deleted and ask for confirmation (except with `--yes`).
2. `--dry-run` only prints.
3. Only touch paths under `<root>`; ids must match the UUID pattern (blocks `../`).
4. Never delete a running session.
5. Never test on the real `~/.claude`; use a temp folder via `CLAUDE_CONFIG_DIR`.

## Technology (installed, versions pinned)

| Purpose | Library |
|---|---|
| Runtime | Node >= 22.12 (stated in `engines` of `package.json`; users switch versions themselves) |
| Language | TypeScript |
| Command definitions | `commander` |
| Multi-select + search | `@clack/prompts` (`autocompleteMultiselect`) |
| Dev runner | `tsx` |
| Tests | `vitest` |

Why these: the most popular in their group (by npm downloads), and `@clack/prompts` is the only library checked that has multi-select with search built in.

**Prompt input (`src/prompt-io.ts`)**: every clack call must pass `...promptIo()`. On Windows (ConPTY, especially the VS Code terminal), clack turns raw mode off and pauses stdin after each prompt and the next prompt turns it back on; keys get swallowed, so re-entering a list (Esc then back in) leaves nothing responding. `promptIo()` turns raw mode on once, keeps stdin flowing and feeds keys to clack through one shared stream; `index.ts` calls `releasePromptIo()` on exit.

## Language (i18n)

No library. All displayed text goes through `t("key", { params })`; strings live in `src/locales/`. New text = add the key to both `en.ts` and `vi.ts` (a missing key in `vi.ts` is a typecheck error). Plurals are written `"one|many"`, chosen by the `n` parameter. Do not call `t()` at module level (the language is not chosen yet at import time); `index.ts` calls `initLang()` before building the commands. Adding a language = add a file `locales/<code>.ts` and one line in `LANGS` (`i18n.ts`). Code comments are in Vietnamese. Docs live in `docs/vn/` (original, Vietnamese) and `docs/eng/` (English translation).

## Status

| Part | Status | Note |
|---|---|---|
| Project skeleton (TypeScript, commander, clack, vitest) | Done | Node >= 22.12 |
| Read Claude projects and sessions | Done | Title from `/rename`, AI title, first prompt or first slash command name |
| Delete sessions (`msc delete`) | Done | Has `--dry-run`, `--yes`, `--permanent`; choose backup or permanent delete |
| Backup, `msc trash`, `msc restore` | Done | Asks `[y/N]` to clean backups older than 30 days |
| Interactive screens (`msc`) | Done | Tab multi-select, type to filter, Esc to go back |
| EN/VI language, `msc language` | Done | Default EN, asked on first run with a terminal |
| Automated tests | Done | Run on a fake folder |
| Trial on a real terminal (`npm link`) | **Not yet** | Done by the user, see README |

## Extending

### Add a new agent (e.g. Codex)
1. Write `src/agents/<agent>.ts` following the `AgentAdapter` interface (`listProjects`, `listSessions`, `planDelete`, `root`).
2. Register it in `src/agents/index.ts`.
3. Write `docs/vn/<agent>-storage.md` and `docs/eng/<agent>-storage.md` (where sessions are stored, what to delete), like `claude-storage.md`.
4. Add tests on a fake folder like `test/claude.test.ts`.
5. Use it with `msc --agent <name>`.

Shared parts that need no change: UI, backup/restore, delete, `trash`. One open point: backup records `agent` and `root` in the manifest, so each agent needs its own `root`; `msc restore` currently only looks at the selected agent.

### Later

| Item | Note |
|---|---|
| Show the hidden `claude -p` / SDK sessions | The `entrypoint` value of this kind is unknown |
| `Ctrl+A` to see all projects | Like Claude's picker |
| `--clean-history` | Filter lines in `history.jsonl`, must be saved into the backup so it can be restored |
| `--keep-days` | Change backup retention (currently fixed at 30 days) |
| `--json` | Print JSON for scripts |
| `--resume` | Open `claude --resume <id>` after selecting |
| Tell Esc from Ctrl+C | Depends on the prompt library |
| Add the side folder `<id>/` size to the list | Currently only the `.jsonl` file is counted |
| Read the `.jsonl` file line by line | Currently reads the whole file, slow for very large files |
| Read the version from `package.json` | Currently hard-coded `0.0.1` in `src/index.ts` |
| Publish to npm | **The last step.** See `publish.md` |

# Where Claude stores sessions

Sources: Claude Code docs (`sessions` and `claude-directory` pages) and checks on the dev machine (version 2.1.337).
`<root>` = `$CLAUDE_CONFIG_DIR` if set, otherwise `~/.claude/`.

## What belongs to one session (`<id>`)

`msc` deletes / backs up the items below; **any item that does not exist is skipped**.

| Path | Content | Note |
|---|---|---|
| `projects/<project>/<id>.jsonl` | The whole conversation | **Required.** This is what `--resume` lists |
| `projects/<project>/<id>/` | Side folder: `subagents/`, `tool-results/`, `mcp-tasks/` | Per the docs |
| `projects/<project>/<id>.orphaned-*`, `<id>.jsonl.superseded-*` | Old transcript copies | Per the docs |
| `file-history/<id>/` | Snapshots for undoing file edits | |
| `session-env/<id>/` | Environment variables | |
| `debug/<id>.txt` | Debug log | |
| `image-cache/<id>/`, `uploads/<id>/`, `dev-mods/<id>/` | Image cache, uploaded files | Per the docs |

The format is set by Claude and changes between versions, so re-check this table whenever Claude updates.

## Never touched

`projects/<project>/memory/` (shared by the whole project), `history.jsonl`, `~/.claude.json`, `settings.json`, `.credentials.json`, `plugins/`, `shell-snapshots/`, `backups/`.

## How Claude cleans up by itself (for reference)

- Automatically deletes files older than `cleanupPeriodDays` (default 30 days).
- `claude purge [path]` deletes the data of **a whole project**, with `--dry-run` and `--yes`; there is no command to delete a single session.

## About the `.jsonl` file

Each line is a JSON object with a `type` field. `cwd`, `gitBranch`, `timestamp` are on `user`/`system`/`attachment` lines, **not** on the first lines. The AI title is on the `ai-title` line (field `aiTitle`). Corrupt lines are skipped.

Running sessions: Claude writes a registry `<root>/sessions/<pid>.json` for each process (`pid`, `sessionId`, `status` busy/waiting/idle, `kind`, `cwd`...). A session is running = a file with that `sessionId` exists and its `pid` is alive (`process.kill(pid, 0)`). The official docs only mention reading status with `claude agents --json` (which has `pid`, `status`, `sessionId`); this registry file is **not in the docs**, it was read from a real machine (Claude 2.1.348), so it may change. If there is no `sessions/` folder (older versions), mtime < 5 minutes is used. Not handled: background sessions (`claude --bg`, state in `jobs/<id>/state.json`); a pid reused after a crash only causes an unnecessary lock.

## Verified while coding (step 2)

- **Title from the prompt:** the first `user` lines are often noise (`isMeta: true`, or content starting with `<command-name>`, `<local-command-caveat>`). They must be dropped. A session containing only slash commands (`/clear`, `/login`...) with no real prompt → take the **command name** from the `<command-name>` tag and drop `<command-args>` (checked against `claude --resume`: a `/clear` session with arguments still shows `/clear`). No command either → "(no title)". `message.content` may be a string or an array of blocks.
- **`ai-title`:** many sessions don't have one; if there are several lines, take the last.
- **`/rename` name:** a line `{"type":"custom-title","customTitle":"..."}` (with `agent-name`), possibly repeated → take the last. Higher priority than `ai-title`. There is also a file `<id>/custom-title.json` in the session's side folder (deleted together with the `<id>/` folder).
- **Detecting `claude -p`/SDK:** each `user` line has an `entrypoint` field (seen value: `cli`). ❓ The value for `-p` sessions is unknown, so they are not filtered yet. Currently only sessions whose first prompt is `/loop` are filtered.

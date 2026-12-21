# manage-session-cli (`msc`)

> **English** · [Tiếng Việt](README.vi.md)

A CLI to view and delete sessions of AI coding agents. Currently supports **Claude Code**; designed so other agents can be added.

> Status: **v0.1.0**, first public release.

![msc sessions: pick sessions to delete](docs/images/sessions.svg)

![msc: choose how to delete](docs/images/delete.svg)

_Example data. Sessions that are still running are locked and cannot be selected._

## Why

`claude --resume` only lists sessions; it has no key to delete one. Claude has `claude purge`, but it deletes a **whole project**, not a **single session**.

## Requirements

Node.js **22.12 or newer** (check with `node -v`).

## Install

```bash
npm install -g manage-session-cli
msc --help
```

Or run it once without installing: `npx manage-session-cli`.

> **Warning:** `msc` deletes files under `~/.claude/`. By default it moves them to a restorable backup (kept 30 days) and always asks for confirmation. Use `--dry-run` to preview. Permanent delete (`--permanent`) cannot be undone.

## Install from source (for development)

```bash
git clone <repo-url> && cd manage-session-cli
npm install
npm run build      # compile to dist/
npm link           # create the global msc command (undo: npm unlink -g manage-session-cli)
```

To skip the global install, run straight from source: `npm run dev -- <command>`, e.g. `npm run dev -- projects`.

Other commands: `npm test` (run tests), `npm run typecheck` (type check).

## Try it safely first

`msc` works on the real `~/.claude/`. To try it on fake data, point it elsewhere (only affects that terminal):

```bash
export CLAUDE_CONFIG_DIR=/tmp/msc-demo/claude   # where sessions are looked up
export MSC_TRASH_DIR=/tmp/msc-demo/trash        # where backups go
```

Create this folder yourself, with the layout `projects/<name>/<uuid>.jsonl`. Remove the variables with `unset CLAUDE_CONFIG_DIR MSC_TRASH_DIR`.

## Usage

```
msc projects            # 1. pick a project
msc sessions [project]  # 2. pick the sessions to delete (checkboxes [ ])
                        # 3. choose how: move to backup (restorable) or delete permanently
msc trash               # list sessions moved to backup
msc restore <id>        # restore one
msc language [en|vi]    # change display language (default en, asked on first run)
```

Running `msc` with no arguments walks through all the steps above with an interactive UI.

`msc --help` lists the commands, `msc --version` prints the version.

## Documentation

| File | Content |
|---|---|
| [docs/eng/commands.md](docs/eng/commands.md) | Commands, screens, data sources |
| [docs/eng/delete-and-backup.md](docs/eng/delete-and-backup.md) | The two ways to delete and how backup works |
| [docs/eng/claude-storage.md](docs/eng/claude-storage.md) | Where Claude stores sessions |
| [docs/eng/architecture.md](docs/eng/architecture.md) | Code layout, safety, status, extending |
| [docs/eng/publish.md](docs/eng/publish.md) | How to release a new version |

Vietnamese originals: [docs/vn/](docs/vn/).

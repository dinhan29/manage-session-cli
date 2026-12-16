# Commands

Claude data root (`<root>`): `$CLAUDE_CONFIG_DIR` if set, otherwise `~/.claude/`.

## 1. `msc projects`: list projects

| Shown | Taken from |
|---|---|
| Project | Subfolders of `<root>/projects/` |
| Real path | The `cwd` field in one of the project's `.jsonl` files (not derived from the folder name, because the name loses information) |
| Session count | Number of `<id>.jsonl` files in the project folder |
| Size | Total size of those files |

Pick a project → go to command 2.

**Going back:** in the `msc` / `msc projects` flow, `Esc` in the session list returns to the project list; `Esc` in the project list exits. After deleting (or choosing "Cancel" at the delete-method step) you return to the refreshed session list. `msc sessions [project]` goes straight to the session list, so `Esc` exits. The prompt library cannot tell `Esc` from `Ctrl+C`, so `Ctrl+C` also only goes back one step.

In a terminal, `msc`, `msc projects` and `msc sessions` are all interactive pickers. Without a terminal (pipe, script) they just print the list.

## 2. `msc sessions [project]`: list sessions

Like `claude --resume` (plain printout when there is no terminal), plus a `[ ]` checkbox at the start of each row. An empty `[project]` means the current directory.

```
 Sessions - /Users/dinhan/Projects/learn-vocabulary
 > [x] Context7 MCP plugin              2 hours ago   main    1.2MB
   [ ] Add vocabulary learning feature  3 days ago    main    340.1KB
 type to search - tab to select - enter to delete - esc to go back
```

| Shown | Taken from |
|---|---|
| List | `<root>/projects/<project>/<id>.jsonl` |
| Title | Tried in order: name set with `/rename` (`custom-title` line) → `ai-title` line → first `user` prompt → **first slash command name** (`/clear`, `/login`; arguments dropped) → "(no title)" |
| Time | mtime of the `.jsonl` ("2 hours ago") |
| Git branch | The `gitBranch` field |
| Size | Size of the `.jsonl`, formatted like `claude --resume`: one decimal, no space (`3.7KB`, `1.3MB`) |

**Matches `claude --resume`:** sessions created by `claude -p` / the Agent SDK, and sessions whose first prompt is `/loop`, are not shown. A running session is marked and cannot be selected.

**Layout:** two lines per session, like `claude --resume`: the title on top, then `time · branch · size` below (plus `running` if applicable). The search box filters by title and branch only, not by the info line. Time comes from the file's `mtime`; it is not confirmed whether `claude --resume` uses `mtime` or the last line's timestamp (the two differ by about ten seconds).

| Key | Action |
|---|---|
| `↑` `↓` / `k` `j` | Move |
| `Tab` | Select / deselect (Space is a search character, not a select key) |
| Type text | Filter by title (no need to press `/`) |
| `Enter` | Go to the delete step (command 3). Does nothing if nothing is selected |
| `Esc` | Go back one step (see above) |

**Multi-select (shared with `msc trash`, `src/multipick.ts`):** the "All" row at the top syncs both ways with the boxes below (tick them all and it ticks itself; untick one and it unticks). Running sessions are locked and do not count. The `Selected x/y` line only shows once something is ticked. Enter with nothing ticked does nothing and says nothing.

## 3. `msc delete <id...>`: delete

After selecting in command 2 you enter this step automatically. It shows the sessions, then asks how to delete:

```
Delete 2 sessions:
  - Context7 MCP plugin   (1.2MB)
  - /clear                (12.0KB)

Choose how to delete:
 > Move to backup         restorable for 30 days   (default)
   Delete permanently     CANNOT be restored
   Cancel
```

Details on the two ways and how they differ: [delete-and-backup.md](delete-and-backup.md).

| Flag | Meaning |
|---|---|
| `--dry-run` | Only print the paths that would be affected |
| `--permanent` | Delete permanently (skip backup) |
| `--yes` | Skip the confirmation prompt (for scripts) |

## 4. `msc trash` and `msc restore <id>`

| Command | Action |
|---|---|
| `msc trash` | With a terminal: pick a project (grouped by `projectPath` in the manifest) → backup list in the style of `msc sessions` (Tab selects; the "All" row at the top syncs both ways with the boxes below; a `Selected x/y` line; Enter with nothing ticked does nothing and says nothing, the screen stays) → action menu, default **Restore**, then "Delete permanently" (red, asks `[y/N]` again). Restoring many sessions: one that fails (file conflict) is reported on its own, the rest are still restored. Esc goes back one step. Without a terminal: prints a flat list with deletion date and expiry date |
| `msc trash --empty` | Permanently delete all backups right now |
| `msc restore <id>` | Put the session back where it was; `claude --resume` sees it again. Refuses if a file with the same name already exists there |

On every command, if any backup is older than 30 days, it asks `[y/N]` whether to delete it (see `delete-and-backup.md`).

## 5. `msc language [lang]`: display language

Supports `en` (default) and `vi`. Everything `msc` prints (command descriptions, prompts, messages, "2 hours ago") follows this language. Not translated: session titles, paths, raw OS errors.

| Command | Action |
|---|---|
| `msc language vi` | Set and save immediately (usable in scripts). An invalid code prints an error, exit code 1 |
| `msc language` | With a terminal: shows a picker. Without one: prints the current language |

**How the language is chosen, in order:** the `MSC_LANG` variable → `language` in `~/.msc/config.json` → ask once (below) → `en`.

**First run** = the first time `msc` runs with a terminal and no config exists (not at `npm install` time). It shows an `English / Tiếng Việt` menu and saves the choice. Esc = use `en` this time, don't save, ask again next time. It does not ask when: there is no terminal (scripts must not hang), `--help`, `--version`, `msc language`.

`MSC_LANG` wins over the config: if it is set, `msc language` still saves but has no effect yet. `MSC_CONFIG_DIR` changes the config folder (used in tests).

**Not translated yet:** syntax error messages and `(default: ...)` labels generated by commander. The delete confirmation is still `[y/N]` in both languages.

## `msc --help` and `msc --version`

| Command | Action |
|---|---|
| `msc --help` (`-h`) | List commands and shared flags |
| `msc <command> --help` | Flags of that command only, e.g. `msc delete --help` |
| `msc --version` (`-V`) | Print this CLI's version |

Both are generated by `commander`; no extra handling code is needed.

## Shared flags

`--agent <name>` selects the agent, default `claude`.

## Later

See the full list in the "Extending" section of `architecture.md`.

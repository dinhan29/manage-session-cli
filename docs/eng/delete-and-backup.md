# The two ways to delete, and backup

## How they differ

| | Move to backup (default) | Delete permanently |
|---|---|---|
| Still in `claude --resume` | No | No |
| Restorable | **Yes**, with `msc restore` | **No** |
| Files still on disk | Yes, in `~/.msc-trash/` until they expire | No |
| Frees disk space now | No | Yes |
| Similar Claude command | None | `claude purge` ("This can't be undone") |
| Use when | Everyday cleanup, afraid of deleting by mistake | You need it truly gone (privacy, free disk) |

Difference from Claude: `claude purge` deletes a whole **project** at once and cannot be undone. `msc` deletes single **sessions** and defaults to backup.

Safe default: "Move to backup". "Delete permanently" must be chosen explicitly and asks `[y/N]` once more.

## How backup works

The backup folder belongs to `msc` (Claude doesn't know about it): `~/.msc-trash/`.

1. On delete, `msc` **moves** (does not copy) the session's files to `~/.msc-trash/<date-time>_<id>/`.
2. Each file keeps its path relative to `<root>`, e.g. `projects/-Users-.../<id>.jsonl`.
3. A `manifest.json` goes with it: id, title, deletion date, expiry date, file list.
4. Claude can't see this folder, so the session disappears from `claude --resume` immediately.

**Restore:** `msc restore <id>` moves the files back to the original place. If a file with the same name is already there, it refuses and never overwrites.

**Expired backups (30 days, fixed):** `msc` **does not delete automatically**. On every command, if any backup is older than 30 days, it shows a notice and asks:

```
2 sessions in backup are older than 30 days (3.1 MB). Delete permanently? (y/N)
```

- `N` or Enter: delete nothing, run the command normally (it asks again next time).
- `y`: delete the expired backups, then run the command normally.
- With no terminal (script, pipe) it does not ask.
- Folders in `~/.msc-trash/` without a valid `manifest.json` are skipped and never deleted.
- The retention comes from `expiresAt` in the manifest (fixed at deletion time). An expired backup that hasn't been cleaned up can still be restored.

## Notes

- A backup is still real data on disk until it expires. To remove it right now: `--permanent` or `msc trash --empty`.
- Filtering lines out of `history.jsonl` is not done in the first stage, so it is not part of the backup.

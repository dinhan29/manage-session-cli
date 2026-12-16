// Source language (English). `vi.ts` must have exactly these keys (enforced by typecheck).
// Plurals: "one|many", chosen by the `n` parameter (n === 1 takes the left side). Parameters: {name}.
const en = {
  // commander
  "app.description": "View and delete sessions of AI coding agents (currently: Claude Code)",
  "help.option": "display help for command",
  "help.command": "display help for command",
  "version.option": "output the version number",
  "help.usage": "Usage:",
  "help.options": "Options:",
  "help.globalOptions": "Global Options:",
  "help.commands": "Commands:",
  "help.arguments": "Arguments:",
  "opt.agent": "agent to manage",
  "opt.dryRun": "print only, delete nothing",
  "opt.permanent": "delete permanently, skip backup",
  "opt.yes": "skip the confirmation step",
  "opt.empty": "permanently delete all backups",
  "arg.project": "project path (default: current directory)",
  "arg.sessionIds": "session id",
  "arg.sessionId": "session id",
  "arg.lang": "language code",
  "cmd.projects": "List projects that have sessions",
  "cmd.sessions": "List the sessions of a project, pick some to delete",
  "cmd.delete": "Delete sessions",
  "cmd.trash": "View backups (deleted sessions)",
  "cmd.restore": "Restore a session from backup",
  "cmd.language": "Show or change the display language",

  // chung
  "count.sessions": "{n} session|{n} sessions",
  "time.justNow": "just now",
  "common.cancelled": "Cancelled.",
  "common.exited": "Exited.",
  "common.noTty": "No terminal to ask for confirmation. Add --yes if you are sure.",
  "state.running": "running",
  "state.runningMark": "[running]",
  "list.noProjects": "No projects.",
  "list.noSessions": "This project has no sessions.",
  "session.noTitle": "(no title)",
  "sessions.notFound": 'Project not found: {p}. Run "msc projects" to list them.',

  // language
  "language.firstRun": "Choose language / Chọn ngôn ngữ",
  "language.choose": "Choose language",
  "language.current": "Current language: {name}",
  "language.set": "Language set to {name}.",
  "language.invalid": 'Unsupported language "{x}". Supported: {list}.',

  // pick project / session
  "pick.project": "Choose a project (Esc to exit):",
  "pick.sessionsOf": "Sessions of {path}",
  "pick.all": "All {n} session|All {n} sessions",
  "pick.search": "Type to search...",
  "pick.searchLabel": "Search:",
  "pick.results": "{n} result|{n} results",
  "pick.noResults": "No results",
  "pick.selected": "{n} session selected|{n} sessions selected",
  "pick.count": "Selected {n}/{total}",
  "pick.hint": "↑/↓ move • Tab/Space select • Enter choose action • Esc back",

  // delete
  "delete.total": "Total: {n} item, {size}|Total: {n} items, {size}",
  "delete.skipRunning": "Skipped: session seems to be running, not deleted.",
  "delete.dryRun": "--dry-run: nothing deleted.",
  "delete.chooseHow": "Delete {n} session ({size}). Choose how:|Delete {n} sessions ({size}). Choose how:",
  "delete.toBackup": "Move to backup",
  "delete.toBackupHint": "restorable for {days} days",
  "delete.permanent": "Delete permanently",
  "delete.permanentHint": "CANNOT be restored",
  "delete.cancel": "Cancel",
  "delete.confirmPermanent": "PERMANENTLY delete {n} session ({size})? This cannot be undone.|PERMANENTLY delete {n} sessions ({size})? This cannot be undone.",
  "delete.donePermanent": "Permanently deleted: {id}",
  "delete.doneBackup": "Moved to backup: {id}  (restore: msc restore {id})",
  "delete.error": "{id}: error while deleting: {msg}",

  // backup
  "backup.expiredAsk": "{n} session in backup is older than {days} days ({size}). Delete permanently?|{n} sessions in backup are older than {days} days ({size}). Delete permanently?",
  "backup.expiredDone": "Deleted {n} expired backup.|Deleted {n} expired backups.",
  "backup.expiredFail": "Could not clean expired backups: {msg}",
  "backup.empty": "Backup is empty.",
  "backup.deleted": "deleted {ago}",
  "backup.expired": "expired",
  "backup.daysLeft": "{n} day left|{n} days left",
  "backup.confirmEmpty": "PERMANENTLY delete all {n} backup? This cannot be undone.|PERMANENTLY delete all {n} backups? This cannot be undone.",
  "backup.emptied": "Deleted {n} backup.|Deleted {n} backups.",
  "backup.notFound": '{id}: not in backup. Run "msc trash" to list.',
  "backup.restored": 'Restored: {id} ("{title}")',
  "backup.otherRoot": "Backup belongs to a different root directory ({root}), refusing.",
  "backup.exists": "Already exists, not overwriting: {path}",

  // interactive msc trash
  "trash.unknownProject": "(unknown project)",
  "trash.pickProject": "Backup - choose a project (Esc to exit):",
  "trash.backupsOf": "Backups of {path}",
  "trash.all": "All {n} session ({size})|All {n} sessions ({size})",
  "trash.chosen": "{n} session selected · {size}|{n} sessions selected · {size}",
  "trash.restore": "Restore",
  "trash.restoreHint": "put back into claude --resume",
  "trash.purge": "Delete permanently",
  "trash.purgeHint": "cannot be undone",
  "trash.back": "Back",
  "trash.purged": "Permanently deleted {n} session.|Permanently deleted {n} sessions.",

  // errors
  "fs.outside": "Path is outside the root directory, refusing: {path}",
  "agent.unsupported": 'Agent "{name}" is not supported. Supported: {list}',
  "agent.invalidId": "Invalid session id: {id}",
  "agent.notFound": "Session not found: {id}",
  "agent.unreadable": "Cannot read session: {id}",
};

export type Key = keyof typeof en;
export default en;

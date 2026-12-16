import { confirm, isCancel } from "@clack/prompts";
import { ago, size } from "./format.js";
import { t } from "./i18n.js";
import { promptIo } from "./prompt-io.js";
import { KEEP_DAYS, isExpired, listTrash, removeEntries, restoreEntry } from "./trash.js";
import type { AgentAdapter } from "./types.js";

const DAY = 86400000;

// Runs at the start of every command: if any backup is expired, ask [y/N]. Must not make the main command fail.
export async function offerCleanExpired(): Promise<void> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return; // no terminal: do not ask
  try {
    const expired = (await listTrash()).filter((e) => isExpired(e));
    if (expired.length === 0) return;
    const bytes = expired.reduce((n, e) => n + e.size, 0);
    const yes = await confirm({
      ...promptIo(),
      message: t("backup.expiredAsk", { n: expired.length, days: KEEP_DAYS, size: size(bytes) }),
      initialValue: false,
    });
    if (isCancel(yes) || !yes) return;
    await removeEntries(expired);
    console.log(t("backup.expiredDone", { n: expired.length }) + "\n");
  } catch (e) {
    console.error(t("backup.expiredFail", { msg: (e as Error).message }));
  }
}

export async function runTrash(opts: { empty?: boolean; yes?: boolean }): Promise<boolean> {
  const entries = await listTrash();
  if (entries.length === 0) {
    console.log(t("backup.empty"));
    return true;
  }
  for (const e of entries) {
    const left = Math.ceil((e.expiresAt.getTime() - Date.now()) / DAY);
    const status = isExpired(e) ? t("backup.expired") : t("backup.daysLeft", { n: left });
    console.log(`${e.id}  ${e.title.slice(0, 40).padEnd(40)} ${t("backup.deleted", { ago: ago(e.deletedAt) }).padEnd(18)} ${status.padEnd(14)} ${size(e.size).padStart(8)}`);
  }
  if (!opts.empty) return true;
  if (!opts.yes) {
    if (!process.stdin.isTTY) {
      console.error(t("common.noTty"));
      return false;
    }
    const sure = await confirm({ ...promptIo(), message: t("backup.confirmEmpty", { n: entries.length }), initialValue: false });
    if (isCancel(sure) || !sure) return true;
  }
  await removeEntries(entries);
  console.log(t("backup.emptied", { n: entries.length }));
  return true;
}

export async function runRestore(agent: AgentAdapter, id: string): Promise<boolean> {
  const entry = (await listTrash()).find((e) => e.id === id && e.agent === agent.name); // newest first
  if (!entry) {
    console.error(t("backup.notFound", { id }));
    return false;
  }
  try {
    await restoreEntry(entry, agent.root);
    console.log(t("backup.restored", { id, title: entry.title }));
    return true;
  } catch (e) {
    console.error(`${id}: ${(e as Error).message}`);
    return false;
  }
}

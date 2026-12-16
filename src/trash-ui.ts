import { styleText } from "node:util";
import { cancel, confirm, isCancel, select } from "@clack/prompts";
import { ago, size } from "./format.js";
import { t } from "./i18n.js";
import { pickMany } from "./multipick.js";
import { promptIo } from "./prompt-io.js";
import { isExpired, listTrash, removeEntries, restoreEntry, type TrashEntry } from "./trash.js";
import type { AgentAdapter } from "./types.js";

const DAY = 86400000;
const ALL = "__all__";
const unknown = () => t("trash.unknownProject");

interface Group {
  path: string;
  entries: TrashEntry[];
}

function groupByProject(entries: TrashEntry[]): Group[] {
  const map = new Map<string, TrashEntry[]>();
  for (const e of entries) {
    const key = e.projectPath || unknown();
    map.set(key, [...(map.get(key) ?? []), e]);
  }
  return [...map].map(([path, list]) => ({ path, entries: list })); // entries are already sorted newest first
}

const left = (e: TrashEntry) => (isExpired(e) ? t("backup.expired") : t("backup.daysLeft", { n: Math.ceil((e.expiresAt.getTime() - Date.now()) / DAY) }));
const total = (list: TrashEntry[]) => size(list.reduce((n, e) => n + e.size, 0));

async function pickGroup(agent: AgentAdapter): Promise<Group | undefined> {
  const groups = groupByProject((await listTrash()).filter((e) => e.agent === agent.name));
  if (groups.length === 0) {
    console.log(t("backup.empty"));
    return;
  }
  const choice = await select({
    ...promptIo(),
    message: t("trash.pickProject"),
    options: groups.map((g) => ({
      value: g.path,
      label: g.path,
      hint: `${t("count.sessions", { n: g.entries.length })} · ${total(g.entries)} · ${t("backup.deleted", { ago: ago(g.entries[0].deletedAt) })}`,
    })),
  });
  if (isCancel(choice)) {
    cancel(t("common.exited"));
    return;
  }
  return groups.find((g) => g.path === choice);
}

// Action step for the selected backups. Returns false on error.
async function act(agent: AgentAdapter, chosen: TrashEntry[]): Promise<boolean> {
  const action = await select({
    ...promptIo(),
    message: t("trash.chosen", { n: chosen.length, size: total(chosen) }),
    initialValue: "restore",
    options: [
      { value: "restore", label: t("trash.restore"), hint: t("trash.restoreHint") },
      { value: "purge", label: styleText("red", t("trash.purge")), hint: t("trash.purgeHint") },
      { value: "back", label: t("trash.back") },
    ],
  });
  if (isCancel(action) || action === "back") return true;
  if (action === "purge") {
    const sure = await confirm({ ...promptIo(), message: t("delete.confirmPermanent", { n: chosen.length, size: total(chosen) }), initialValue: false });
    if (isCancel(sure) || !sure) return true;
    await removeEntries(chosen);
    console.log(t("trash.purged", { n: chosen.length }));
    return true;
  }
  let ok = true;
  for (const e of chosen) {
    try {
      await restoreEntry(e, agent.root);
      console.log(t("backup.restored", { id: e.id, title: e.title }));
    } catch (err) {
      ok = false;
      console.error(`${e.id}: ${(err as Error).message}`);
    }
  }
  return ok;
}

// Backup list of one project: type to filter, Tab to select, Enter -> restore/delete. Esc returns to the project list.
async function pickInGroup(agent: AgentAdapter, path: string): Promise<boolean> {
  let ok = true;
  for (;;) {
    const entries = (await listTrash()).filter((e) => e.agent === agent.name && (e.projectPath || unknown()) === path);
    if (entries.length === 0) return ok;
    const byId = new Map(entries.map((e) => [e.id, e]));
    const ids = await pickMany({
      ...promptIo(),
      message: t("trash.backupsOf", { path }),
      maxItems: 12,
      allValue: ALL,
      // Same style as the session list: a one-line title, info on the line below.
      options: [
        { value: ALL, label: t("trash.all", { n: entries.length, size: total(entries) }) + "\n" },
        ...entries.map((e) => ({
          value: e.id,
          label: `${e.title || e.id}\n  ${[t("backup.deleted", { ago: ago(e.deletedAt) }), left(e), size(e.size)].join(" · ")}\n`,
        })),
      ],
      filter: (search, option) => option.value === ALL || !!byId.get(option.value)?.title.toLowerCase().includes(search.toLowerCase()),
    });
    if (typeof ids === "symbol") return ok; // Esc / Ctrl+C
    const chosen = entries.filter((e) => ids.includes(e.id));
    if (!(await act(agent, chosen))) ok = false;
  }
}

// msc trash: project -> backup -> restore / delete permanently (multi-select or all).
export async function runTrashInteractive(agent: AgentAdapter): Promise<boolean> {
  let ok = true;
  for (;;) {
    const group = await pickGroup(agent);
    if (!group) return ok;
    if (!(await pickInGroup(agent, group.path))) ok = false;
  }
}

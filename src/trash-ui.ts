import { styleText } from "node:util";
import { cancel, confirm, isCancel, select } from "@clack/prompts";
import { ago, size } from "./format.js";
import { pickMany } from "./multipick.js";
import { promptIo } from "./prompt-io.js";
import { isExpired, listTrash, removeEntries, restoreEntry, type TrashEntry } from "./trash.js";
import type { AgentAdapter } from "./types.js";

const DAY = 86400000;
const ALL = "__all__";
const UNKNOWN = "(không rõ project)";

interface Group {
  path: string;
  entries: TrashEntry[];
}

function groupByProject(entries: TrashEntry[]): Group[] {
  const map = new Map<string, TrashEntry[]>();
  for (const e of entries) {
    const key = e.projectPath || UNKNOWN;
    map.set(key, [...(map.get(key) ?? []), e]);
  }
  return [...map].map(([path, list]) => ({ path, entries: list })); // entries đã sắp mới nhất trước
}

const left = (e: TrashEntry) => (isExpired(e) ? "đã hết hạn" : `còn ${Math.ceil((e.expiresAt.getTime() - Date.now()) / DAY)} ngày`);
const total = (list: TrashEntry[]) => size(list.reduce((n, e) => n + e.size, 0));

async function pickGroup(agent: AgentAdapter): Promise<Group | undefined> {
  const groups = groupByProject((await listTrash()).filter((e) => e.agent === agent.name));
  if (groups.length === 0) {
    console.log("Backup trống.");
    return;
  }
  const choice = await select({
    ...promptIo(),
    message: "Backup - chọn project (Esc để thoát):",
    options: groups.map((g) => ({
      value: g.path,
      label: g.path,
      hint: `${g.entries.length} session · ${total(g.entries)} · xoá ${ago(g.entries[0].deletedAt)}`,
    })),
  });
  if (isCancel(choice)) {
    cancel("Đã thoát.");
    return;
  }
  return groups.find((g) => g.path === choice);
}

// Bước hành động cho các backup đã chọn. Trả về false nếu có lỗi.
async function act(agent: AgentAdapter, chosen: TrashEntry[]): Promise<boolean> {
  const action = await select({
    ...promptIo(),
    message: `${chosen.length} session đã chọn · ${total(chosen)}`,
    initialValue: "restore",
    options: [
      { value: "restore", label: "Khôi phục", hint: "đưa về lại claude --resume" },
      { value: "purge", label: styleText("red", "Xoá vĩnh viễn"), hint: "không thể hoàn tác" },
      { value: "back", label: "Quay lại" },
    ],
  });
  if (isCancel(action) || action === "back") return true;
  if (action === "purge") {
    const sure = await confirm({ ...promptIo(), message: `Xoá VĨNH VIỄN ${chosen.length} session (${total(chosen)})? Không thể hoàn tác.`, initialValue: false });
    if (isCancel(sure) || !sure) return true;
    await removeEntries(chosen);
    console.log(`Đã xoá vĩnh viễn ${chosen.length} session.`);
    return true;
  }
  let ok = true;
  for (const e of chosen) {
    try {
      await restoreEntry(e, agent.root);
      console.log(`Đã khôi phục: ${e.id} ("${e.title}")`);
    } catch (err) {
      ok = false;
      console.error(`${e.id}: ${(err as Error).message}`);
    }
  }
  return ok;
}

// Danh sách backup của một project: gõ để lọc, Tab chọn, Enter -> khôi phục/xoá. Esc quay lại danh sách project.
async function pickInGroup(agent: AgentAdapter, path: string): Promise<boolean> {
  let ok = true;
  for (;;) {
    const entries = (await listTrash()).filter((e) => e.agent === agent.name && (e.projectPath || UNKNOWN) === path);
    if (entries.length === 0) return ok;
    const byId = new Map(entries.map((e) => [e.id, e]));
    const ids = await pickMany({
      ...promptIo(),
      message: `Backup của ${path}`,
      maxItems: 12,
      allValue: ALL,
      // Cùng kiểu danh sách session: tiêu đề một dòng, dòng dưới là thông tin.
      options: [
        { value: ALL, label: `Tất cả ${entries.length} session (${total(entries)})\n` },
        ...entries.map((e) => ({
          value: e.id,
          label: `${e.title || e.id}\n  ${[`xoá ${ago(e.deletedAt)}`, left(e), size(e.size)].join(" · ")}\n`,
        })),
      ],
      filter: (search, option) => option.value === ALL || !!byId.get(option.value)?.title.toLowerCase().includes(search.toLowerCase()),
    });
    if (typeof ids === "symbol") return ok; // Esc / Ctrl+C
    if (ids.length === 0) {
      console.log("Chưa chọn session nào. Dùng Tab để chọn.");
      continue;
    }
    const chosen = entries.filter((e) => ids.includes(e.id));
    if (!(await act(agent, chosen))) ok = false;
  }
}

// msc trash: project -> backup -> khôi phục / xoá vĩnh viễn (chọn nhiều hoặc tất cả).
export async function runTrashInteractive(agent: AgentAdapter): Promise<boolean> {
  let ok = true;
  for (;;) {
    const group = await pickGroup(agent);
    if (!group) return ok;
    if (!(await pickInGroup(agent, group.path))) ok = false;
  }
}

import { confirm, isCancel } from "@clack/prompts";
import { ago, size } from "./format.js";
import { promptIo } from "./prompt-io.js";
import { KEEP_DAYS, isExpired, listTrash, removeEntries, restoreEntry } from "./trash.js";
import type { AgentAdapter } from "./types.js";

const DAY = 86400000;

// Chạy đầu mỗi lệnh: có backup quá hạn thì hỏi [y/N]. Không làm lệnh chính thất bại.
export async function offerCleanExpired(): Promise<void> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return; // không có terminal thì không hỏi
  try {
    const expired = (await listTrash()).filter((e) => isExpired(e));
    if (expired.length === 0) return;
    const bytes = expired.reduce((n, e) => n + e.size, 0);
    const yes = await confirm({
      ...promptIo(),
      message: `Có ${expired.length} session trong backup đã quá ${KEEP_DAYS} ngày (${size(bytes)}). Xoá vĩnh viễn?`,
      initialValue: false,
    });
    if (isCancel(yes) || !yes) return;
    await removeEntries(expired);
    console.log(`Đã xoá ${expired.length} backup quá hạn.\n`);
  } catch (e) {
    console.error(`Không dọn được backup quá hạn: ${(e as Error).message}`);
  }
}

export async function runTrash(opts: { empty?: boolean; yes?: boolean }): Promise<boolean> {
  const entries = await listTrash();
  if (entries.length === 0) {
    console.log("Backup trống.");
    return true;
  }
  for (const e of entries) {
    const left = Math.ceil((e.expiresAt.getTime() - Date.now()) / DAY);
    const status = isExpired(e) ? "đã hết hạn" : `còn ${left} ngày`;
    console.log(`${e.id}  ${e.title.slice(0, 40).padEnd(40)} xoá ${ago(e.deletedAt).padEnd(14)} ${status.padEnd(12)} ${size(e.size).padStart(8)}`);
  }
  if (!opts.empty) return true;
  if (!opts.yes) {
    if (!process.stdin.isTTY) {
      console.error("Không có terminal để hỏi xác nhận. Thêm --yes nếu chắc chắn.");
      return false;
    }
    const sure = await confirm({ ...promptIo(), message: `Xoá VĨNH VIỄN toàn bộ ${entries.length} backup? Không thể hoàn tác.`, initialValue: false });
    if (isCancel(sure) || !sure) return true;
  }
  await removeEntries(entries);
  console.log(`Đã xoá ${entries.length} backup.`);
  return true;
}

export async function runRestore(agent: AgentAdapter, id: string): Promise<boolean> {
  const entry = (await listTrash()).find((e) => e.id === id && e.agent === agent.name); // mới nhất trước
  if (!entry) {
    console.error(`${id}: không có trong backup. Chạy "msc trash" để xem.`);
    return false;
  }
  try {
    await restoreEntry(entry, agent.root);
    console.log(`Đã khôi phục: ${id} ("${entry.title}")`);
    return true;
  } catch (e) {
    console.error(`${id}: ${(e as Error).message}`);
    return false;
  }
}

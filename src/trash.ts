import { cp, mkdir, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, relative } from "node:path";
import { assertInside } from "./fsutil.js";
import type { DeletePlan } from "./types.js";

export const KEEP_DAYS = 30;
export const trashRoot = () => process.env.MSC_TRASH_DIR ?? join(homedir(), ".msc-trash");

async function move(src: string, dest: string): Promise<void> {
  await mkdir(dirname(dest), { recursive: true });
  try {
    await rename(src, dest);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EXDEV") throw e;
    // Khác ổ đĩa: sao chép rồi mới xoá bản gốc.
    await cp(src, dest, { recursive: true });
    await rm(src, { recursive: true });
  }
}

// Chuyển các mục của session vào <trash>/<thời-điểm>_<id>/files/<đường-dẫn-tương-đối-so-với-root>.
// manifest.json được ghi TRƯỚC khi di chuyển: nếu lỗi giữa chừng, phần đã chuyển vẫn khôi phục được.
export async function moveToTrash(plan: DeletePlan, agent: string, trash = trashRoot(), keepDays = KEEP_DAYS): Promise<string> {
  const now = new Date();
  const entry = join(trash, `${now.toISOString().replace(/[:.]/g, "-")}_${plan.session.id}`);
  const rels = plan.items.map((it) => {
    assertInside(plan.root, it.path);
    return relative(plan.root, it.path);
  });
  await mkdir(entry, { recursive: true });
  await writeFile(
    join(entry, "manifest.json"),
    JSON.stringify(
      {
        agent,
        id: plan.session.id,
        title: plan.session.title,
        projectPath: plan.projectPath,
        root: plan.root,
        deletedAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + keepDays * 86400000).toISOString(),
        items: rels,
      },
      null,
      2,
    ),
  );
  for (const rel of rels) await move(join(plan.root, rel), join(entry, "files", rel));
  return entry;
}

export async function deletePermanently(plan: DeletePlan): Promise<void> {
  for (const it of plan.items) {
    assertInside(plan.root, it.path);
    await rm(it.path, { recursive: true, force: true });
  }
}

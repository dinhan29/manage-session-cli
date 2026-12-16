import { cp, mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { assertInside, pathSize } from "./fsutil.js";
import { t } from "./i18n.js";
import type { DeletePlan } from "./types.js";

export const KEEP_DAYS = 30;
export const trashRoot = () => process.env.MSC_TRASH_DIR ?? join(homedir(), ".msc-trash");

async function move(src: string, dest: string): Promise<void> {
  await mkdir(dirname(dest), { recursive: true });
  try {
    await rename(src, dest);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EXDEV") throw e;
    // Different disk: copy first, then delete the original.
    await cp(src, dest, { recursive: true });
    await rm(src, { recursive: true });
  }
}

// Move the session's items into <trash>/<timestamp>_<id>/files/<path-relative-to-root>.
// manifest.json is written BEFORE moving: if it fails midway, what was already moved is still restorable.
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

export interface TrashEntry {
  dir: string;
  agent: string;
  id: string;
  title: string;
  projectPath: string;
  root: string;
  deletedAt: Date;
  expiresAt: Date;
  items: string[];
  size: number;
}

// Folders without a valid manifest are skipped (not listed, not deleted).
export async function listTrash(trash = trashRoot()): Promise<TrashEntry[]> {
  let names: string[];
  try {
    names = await readdir(trash);
  } catch {
    return [];
  }
  const out: TrashEntry[] = [];
  for (const name of names) {
    const dir = join(trash, name);
    try {
      const m = JSON.parse(await readFile(join(dir, "manifest.json"), "utf8"));
      const deletedAt = new Date(m.deletedAt);
      const expiresAt = new Date(m.expiresAt);
      if (![m.agent, m.id, m.root].every((v) => typeof v === "string") || !Array.isArray(m.items) || isNaN(+deletedAt) || isNaN(+expiresAt)) continue;
      out.push({
        dir, agent: m.agent, id: m.id, title: String(m.title ?? ""), projectPath: String(m.projectPath ?? ""),
        root: m.root, deletedAt, expiresAt, items: m.items.map(String), size: (await pathSize(dir)) ?? 0,
      });
    } catch {
      continue;
    }
  }
  return out.sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime());
}

export const isExpired = (e: TrashEntry, now = new Date()) => e.expiresAt.getTime() <= now.getTime();

export async function removeEntries(entries: TrashEntry[], trash = trashRoot()): Promise<void> {
  for (const e of entries) {
    assertInside(trash, e.dir);
    await rm(e.dir, { recursive: true, force: true });
  }
}

// Put the session back where it was. Check everything first; on a file conflict, refuse and move nothing.
export async function restoreEntry(e: TrashEntry, expectedRoot: string): Promise<void> {
  if (resolve(e.root) !== resolve(expectedRoot)) throw new Error(t("backup.otherRoot", { root: e.root }));
  const files = join(e.dir, "files");
  const moves = e.items.map((rel) => {
    const src = join(files, rel);
    const dest = join(expectedRoot, rel);
    assertInside(files, src);
    assertInside(expectedRoot, dest);
    return { src, dest };
  });
  for (const m of moves) if (await pathSize(m.dest) !== null) throw new Error(t("backup.exists", { path: m.dest }));
  for (const m of moves) if (await pathSize(m.src) !== null) await move(m.src, m.dest);
  await rm(e.dir, { recursive: true, force: true });
}

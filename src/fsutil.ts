import { readdir, stat } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import { t } from "./i18n.js";

// Reject any path outside root (including via ../).
export function assertInside(root: string, path: string): void {
  const rel = relative(resolve(root), resolve(path));
  if (rel === "" || rel === ".." || rel.startsWith(".." + sep) || resolve(rel) === rel) {
    throw new Error(t("fs.outside", { path }));
  }
}

// Size of a file, or the total of a folder; null if it does not exist.
export async function pathSize(path: string): Promise<number | null> {
  let st;
  try {
    st = await stat(path);
  } catch {
    return null;
  }
  if (!st.isDirectory()) return st.size;
  let total = 0;
  for (const name of await readdir(path)) total += (await pathSize(join(path, name))) ?? 0;
  return total;
}

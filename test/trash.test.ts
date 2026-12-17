import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createClaudeAdapter } from "../src/agents/claude.js";
import { deletePermanently, moveToTrash } from "../src/trash.js";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";

function setup() {
  const root = mkdtempSync(join(tmpdir(), "msc-root-"));
  const trash = mkdtempSync(join(tmpdir(), "msc-trash-"));
  const dir = join(root, "projects", "-tmp-demo");
  mkdirSync(join(dir, A, "subagents"), { recursive: true });
  const line = (id: string) => JSON.stringify({ type: "user", cwd: "/tmp/demo", message: { content: "hi" }, sessionId: id }) + "\n";
  writeFileSync(join(dir, `${A}.jsonl`), line(A));
  writeFileSync(join(dir, A, "subagents", "x.jsonl"), "x");
  writeFileSync(join(dir, `${B}.jsonl`), line(B)); // another session: must not be touched
  mkdirSync(join(root, "session-env", A), { recursive: true });
  // push mtime into the past so it is not treated as running
  return { root, trash, dir, adapter: createClaudeAdapter(root) };
}

describe("backup / permanent delete", () => {
  it("moveToTrash: moves correctly, keeps relative paths, writes a manifest, leaves other sessions alone", async () => {
    const { root, trash, dir, adapter } = setup();
    const plan = await adapter.planDelete(A);
    const entry = await moveToTrash(plan, "claude", trash);

    expect(existsSync(join(dir, `${A}.jsonl`))).toBe(false);
    expect(existsSync(join(dir, A))).toBe(false);
    expect(existsSync(join(root, "session-env", A))).toBe(false);
    expect(existsSync(join(dir, `${B}.jsonl`))).toBe(true);

    expect(existsSync(join(entry, "files", "projects", "-tmp-demo", `${A}.jsonl`))).toBe(true);
    expect(existsSync(join(entry, "files", "projects", "-tmp-demo", A, "subagents", "x.jsonl"))).toBe(true);
    const m = JSON.parse(readFileSync(join(entry, "manifest.json"), "utf8"));
    expect(m).toMatchObject({ agent: "claude", id: A, root });
    expect(m.items.map((p: string) => p.replaceAll("\\", "/"))).toContain(`projects/-tmp-demo/${A}.jsonl`);
    expect(new Date(m.expiresAt).getTime() - new Date(m.deletedAt).getTime()).toBe(30 * 86400000);
  });

  it("deletePermanently: deletes for good, other sessions stay intact", async () => {
    const { root, dir, adapter } = setup();
    await deletePermanently(await adapter.planDelete(A));
    expect(existsSync(join(dir, `${A}.jsonl`))).toBe(false);
    expect(existsSync(join(root, "session-env", A))).toBe(false);
    expect(existsSync(join(dir, `${B}.jsonl`))).toBe(true);
  });

  it("rejects an item outside root", async () => {
    const { root, trash, adapter } = setup();
    const plan = await adapter.planDelete(A);
    plan.items.push({ path: join(root, "..", "evil"), size: 0 });
    await expect(moveToTrash(plan, "claude", trash)).rejects.toThrow(/outside the root/);
    await expect(deletePermanently(plan)).rejects.toThrow(/outside the root/);
  });
});

import { isExpired, listTrash, removeEntries, restoreEntry } from "../src/trash.js";
import { mkdirSync as mk, writeFileSync as wf } from "node:fs";

describe("trash / restore", () => {
  it("restore puts files back and cleans the backup folder", async () => {
    const { root, trash, dir, adapter } = setup();
    await moveToTrash(await adapter.planDelete(A), "claude", trash);
    const [e] = await listTrash(trash);
    expect(e).toMatchObject({ id: A, agent: "claude" });
    await restoreEntry(e, root);
    expect(existsSync(join(dir, `${A}.jsonl`))).toBe(true);
    expect(existsSync(join(dir, A, "subagents", "x.jsonl"))).toBe(true);
    expect(existsSync(e.dir)).toBe(false);
  });

  it("restore refuses on a file conflict and moves nothing", async () => {
    const { root, trash, dir, adapter } = setup();
    await moveToTrash(await adapter.planDelete(A), "claude", trash);
    wf(join(dir, `${A}.jsonl`), "mới");
    const [e] = await listTrash(trash);
    await expect(restoreEntry(e, root)).rejects.toThrow(/Already exists/);
    expect(readFileSync(join(dir, `${A}.jsonl`), "utf8")).toBe("mới");
    expect(existsSync(e.dir)).toBe(true);
  });

  it("restore refuses a backup from a different root", async () => {
    const { trash, adapter } = setup();
    await moveToTrash(await adapter.planDelete(A), "claude", trash);
    const [e] = await listTrash(trash);
    await expect(restoreEntry(e, "/somewhere/else")).rejects.toThrow(/different root/);
  });

  it("expiry: only items older than 30 days; folders without a manifest are skipped", async () => {
    const { trash, adapter } = setup();
    await moveToTrash(await adapter.planDelete(A), "claude", trash);
    mk(join(trash, "thu-muc-la")); wf(join(trash, "thu-muc-la", "x"), "x");
    const entries = await listTrash(trash);
    expect(entries).toHaveLength(1);
    const now = new Date();
    expect(isExpired(entries[0], now)).toBe(false);
    expect(isExpired(entries[0], new Date(now.getTime() + 31 * 86400000))).toBe(true);
    await removeEntries(entries, trash);
    expect(existsSync(join(trash, "thu-muc-la", "x"))).toBe(true); // untouched
    expect(await listTrash(trash)).toHaveLength(0);
  });
});

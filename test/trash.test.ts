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
  writeFileSync(join(dir, `${B}.jsonl`), line(B)); // session khác: không được đụng tới
  mkdirSync(join(root, "session-env", A), { recursive: true });
  // đẩy mtime về quá khứ để không bị coi là đang chạy
  return { root, trash, dir, adapter: createClaudeAdapter(root) };
}

describe("backup / xoá vĩnh viễn", () => {
  it("moveToTrash: di chuyển đúng, giữ đường dẫn tương đối, có manifest, không đụng session khác", async () => {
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
    expect(m.items).toContain(`projects/-tmp-demo/${A}.jsonl`);
    expect(new Date(m.expiresAt).getTime() - new Date(m.deletedAt).getTime()).toBe(30 * 86400000);
  });

  it("deletePermanently: xoá hẳn, session khác còn nguyên", async () => {
    const { root, dir, adapter } = setup();
    await deletePermanently(await adapter.planDelete(A));
    expect(existsSync(join(dir, `${A}.jsonl`))).toBe(false);
    expect(existsSync(join(root, "session-env", A))).toBe(false);
    expect(existsSync(join(dir, `${B}.jsonl`))).toBe(true);
  });

  it("từ chối item nằm ngoài root", async () => {
    const { root, trash, adapter } = setup();
    const plan = await adapter.planDelete(A);
    plan.items.push({ path: join(root, "..", "evil"), size: 0 });
    await expect(moveToTrash(plan, "claude", trash)).rejects.toThrow(/ngoài/);
    await expect(deletePermanently(plan)).rejects.toThrow(/ngoài/);
  });
});

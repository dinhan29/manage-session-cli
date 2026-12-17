import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createClaudeAdapter } from "../src/agents/claude.js";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const D = "44444444-4444-4444-4444-444444444444";
const C = "33333333-3333-3333-3333-333333333333";
const j = (...rows: object[]) => rows.map((r) => JSON.stringify(r)).join("\n") + "\n";

function fakeRoot() {
  const root = mkdtempSync(join(tmpdir(), "msc-"));
  const dir = join(root, "projects", "-tmp-demo");
  mkdirSync(dir, { recursive: true });
  mkdirSync(join(root, "projects", "-tmp-empty", "memory"), { recursive: true });
  const base = { cwd: "/tmp/demo", gitBranch: "main" };
  // A: has ai-title; first line is /clear (must be skipped when taking the title)
  writeFileSync(join(dir, `${A}.jsonl`), j(
    { type: "user", ...base, message: { content: "<command-name>/clear</command-name>" } },
    { type: "user", ...base, message: { content: "hello" } },
    { type: "ai-title", aiTitle: "Tiêu đề AI" },
  ) + "dòng hỏng\n");
  // D: /rename (custom-title) beats ai-title; take the last line
  writeFileSync(join(dir, `${D}.jsonl`), j(
    { type: "user", ...base, message: { content: "hi" } },
    { type: "ai-title", aiTitle: "AI" },
    { type: "custom-title", customTitle: "tên cũ" },
    { type: "custom-title", customTitle: "msg-setup" },
  ));
  // B: no ai-title -> take the first real prompt
  writeFileSync(join(dir, `${B}.jsonl`), j({ type: "user", ...base, message: { content: [{ type: "text", text: "làm giúp tôi X" }] } }));
  // C: /loop -> hidden
  writeFileSync(join(dir, `${C}.jsonl`), j({ type: "user", ...base, message: { content: "/loop 5m check" } }));
  writeFileSync(join(dir, `${A}.jsonl.superseded-1`), "x"); // must be skipped
  return root;
}

describe("claude adapter", () => {
  const a = createClaudeAdapter(fakeRoot());

  it("listProjects: takes cwd, skips projects without sessions", async () => {
    const ps = await a.listProjects();
    expect(ps).toHaveLength(1);
    expect(ps[0]).toMatchObject({ id: "-tmp-demo", path: "/tmp/demo", sessionCount: 4 });
  });

  it("listSessions: titles, skips /loop, tolerates corrupt lines", async () => {
    const ss = await a.listSessions("-tmp-demo");
    const titles = Object.fromEntries(ss.map((s) => [s.id, s.title]));
    expect(titles).toEqual({ [A]: "Tiêu đề AI", [B]: "làm giúp tôi X", [D]: "msg-setup" });
    expect(ss[0].gitBranch).toBe("main");
  });
});

describe("planDelete", () => {
  const root = fakeRoot();
  const a = createClaudeAdapter(root);
  const rel = (plan: { root: string; items: { path: string }[] }) => plan.items.map((i) => i.path.slice(plan.root.length + 1).replaceAll("\\", "/")).sort();

  it("lists only existing items, including side files with the same id", async () => {
    mkdirSync(join(root, "session-env", A), { recursive: true });
    mkdirSync(join(root, "projects", "-tmp-demo", A, "subagents"), { recursive: true });
    mkdirSync(join(root, "file-history", B), { recursive: true }); // belongs to another session: must not be included
    const plan = await a.planDelete(A);
    expect(rel(plan)).toEqual([
      `projects/-tmp-demo/${A}`,
      `projects/-tmp-demo/${A}.jsonl`,
      `projects/-tmp-demo/${A}.jsonl.superseded-1`,
      `session-env/${A}`,
    ]);
    expect(plan.session.title).toBe("Tiêu đề AI");
  });

  it("rejects a bad id or a path escaping root", async () => {
    await expect(a.planDelete("../../etc/passwd")).rejects.toThrow(/Invalid session id/);
    await expect(a.planDelete("99999999-9999-9999-9999-999999999999")).rejects.toThrow(/Session not found/);
  });

  it("running: per registry sessions/<pid>.json + live pid", async () => {
    const root = fakeRoot();
    mkdirSync(join(root, "sessions"));
    writeFileSync(join(root, "sessions", `${process.pid}.json`), JSON.stringify({ pid: process.pid, sessionId: A }));
    writeFileSync(join(root, "sessions", "2147483646.json"), JSON.stringify({ pid: 2147483646, sessionId: B })); // dead pid
    const list = await createClaudeAdapter(root).listSessions("-tmp-demo");
    const run = Object.fromEntries(list.map((s) => [s.id, s.running]));
    expect(run[A]).toBe(true);
    expect(run[B]).toBe(false);
  });
});

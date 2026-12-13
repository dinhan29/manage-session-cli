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
  // A: có ai-title; dòng đầu là /clear (phải bỏ qua khi lấy tiêu đề)
  writeFileSync(join(dir, `${A}.jsonl`), j(
    { type: "user", ...base, message: { content: "<command-name>/clear</command-name>" } },
    { type: "user", ...base, message: { content: "hello" } },
    { type: "ai-title", aiTitle: "Tiêu đề AI" },
  ) + "dòng hỏng\n");
  // D: /rename (custom-title) thắng ai-title; lấy dòng cuối
  writeFileSync(join(dir, `${D}.jsonl`), j(
    { type: "user", ...base, message: { content: "hi" } },
    { type: "ai-title", aiTitle: "AI" },
    { type: "custom-title", customTitle: "tên cũ" },
    { type: "custom-title", customTitle: "msg-setup" },
  ));
  // B: không có ai-title -> lấy prompt đầu thật
  writeFileSync(join(dir, `${B}.jsonl`), j({ type: "user", ...base, message: { content: [{ type: "text", text: "làm giúp tôi X" }] } }));
  // C: /loop -> ẩn
  writeFileSync(join(dir, `${C}.jsonl`), j({ type: "user", ...base, message: { content: "/loop 5m check" } }));
  writeFileSync(join(dir, `${A}.jsonl.superseded-1`), "x"); // phải bị bỏ qua
  return root;
}

describe("claude adapter", () => {
  const a = createClaudeAdapter(fakeRoot());

  it("listProjects: lấy cwd, bỏ project không có session", async () => {
    const ps = await a.listProjects();
    expect(ps).toHaveLength(1);
    expect(ps[0]).toMatchObject({ id: "-tmp-demo", path: "/tmp/demo", sessionCount: 4 });
  });

  it("listSessions: tiêu đề, bỏ /loop, chịu dòng hỏng", async () => {
    const ss = await a.listSessions("-tmp-demo");
    const titles = Object.fromEntries(ss.map((s) => [s.id, s.title]));
    expect(titles).toEqual({ [A]: "Tiêu đề AI", [B]: "làm giúp tôi X", [D]: "msg-setup" });
    expect(ss[0].gitBranch).toBe("main");
  });
});

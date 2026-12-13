#!/usr/bin/env node
import { Command } from "commander";
import { relative, resolve } from "node:path";
import { getAdapter } from "./agents/index.js";
import { ago, size } from "./format.js";

const program = new Command();

program
  .name("msc")
  .description("Xem và xoá session của AI coding agent (hiện: Claude Code)")
  .version("0.0.1")
  .option("--agent <name>", "agent cần quản lý", "claude");

const todo = (name: string) => () => {
  console.log(`msc ${name}: chưa làm (xem docs/architecture.md)`);
};

const agent = () => getAdapter(program.opts().agent);

program
  .command("projects")
  .description("Liệt kê project có session")
  .action(async () => {
    const projects = await agent().listProjects();
    if (projects.length === 0) return console.log("Không có project nào.");
    for (const p of projects) {
      console.log(`${(p.path || `(${p.id})`).padEnd(50)} ${String(p.sessionCount).padStart(3)} session  ${size(p.size).padStart(8)}  ${ago(p.modified)}`);
    }
  });

program
  .command("sessions")
  .argument("[project]", "đường dẫn project (mặc định: thư mục hiện tại)")
  .description("Liệt kê session của project, chọn để xoá")
  .action(async (arg?: string) => {
    const a = agent();
    const target = resolve(arg ?? process.cwd());
    const project = (await a.listProjects()).find((p) => p.path === target || p.id === arg);
    if (!project) {
      console.error(`Không tìm thấy project: ${arg ?? target}. Chạy "msc projects" để xem danh sách.`);
      process.exitCode = 1;
      return;
    }
    console.log(project.path || project.id);
    for (const s of await a.listSessions(project.id)) {
      const mark = s.running ? "  [đang chạy]" : "";
      console.log(`  ${s.title.padEnd(50)} ${ago(s.modified).padEnd(15)} ${s.gitBranch.padEnd(12)} ${size(s.size).padStart(8)}${mark}`);
    }
  });

program
  .command("delete")
  .argument("<ids...>", "session id")
  .option("--dry-run", "chỉ in, không xoá")
  .option("--permanent", "xoá vĩnh viễn, bỏ qua backup")
  .option("--yes", "bỏ qua bước xác nhận")
  .description("Xoá session")
  .action(async (ids: string[], opts: { dryRun?: boolean }) => {
    const a = agent();
    let failed = false;
    for (const id of ids) {
      try {
        const plan = await a.planDelete(id);
        const { session } = plan;
        console.log(`${session.id}  "${session.title}"  (${plan.projectPath || session.projectId})`);
        if (session.running) console.log("  CẢNH BÁO: session có vẻ đang chạy.");
        for (const it of plan.items) console.log(`  ${relative(plan.root, it.path).padEnd(90)} ${size(it.size).padStart(8)}`);
        const total = plan.items.reduce((n, it) => n + it.size, 0);
        console.log(`  Tổng: ${plan.items.length} mục, ${size(total)}`);
      } catch (e) {
        console.error(`${id}: ${(e as Error).message}`);
        failed = true;
      }
    }
    if (opts.dryRun) console.log("\n--dry-run: chưa xoá gì.");
    else console.log("\nXoá thật chưa làm (bước 5). Hãy dùng --dry-run.");
    if (failed) process.exitCode = 1;
  });

program.command("trash").description("Xem backup").option("--empty", "xoá sạch backup").action(todo("trash"));
program.command("restore").argument("<id>").description("Khôi phục session từ backup").action(todo("restore"));

await program.parseAsync();

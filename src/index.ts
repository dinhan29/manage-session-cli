#!/usr/bin/env node
import { Command } from "commander";
import { resolve } from "node:path";
import { offerCleanExpired, runRestore, runTrash } from "./backup.js";
import { isTTY, pickAndDelete, runInteractive } from "./interactive.js";
import { runDelete, type DeleteOpts } from "./delete.js";
import { getAdapter } from "./agents/index.js";
import { ago, size } from "./format.js";
import { runTrashInteractive } from "./trash-ui.js";
import { releasePromptIo } from "./prompt-io.js";

const program = new Command();

program
  .name("msc")
  .description("Xem và xoá session của AI coding agent (hiện: Claude Code)")
  .version("0.0.1")
  .option("--agent <name>", "agent cần quản lý", "claude")
  .action(async () => {
    if (!isTTY()) return program.help(); // không có terminal: chỉ in trợ giúp
    if (!(await runInteractive(agent()))) process.exitCode = 1;
  });

// Trước mỗi lệnh (không chạy với --help): hỏi dọn backup quá hạn.
program.hook("preAction", offerCleanExpired);

const agent = () => getAdapter(program.opts().agent);

program
  .command("projects")
  .description("Liệt kê project có session")
  .action(async () => {
    const a = agent();
    if (isTTY()) {
      if (!(await runInteractive(a))) process.exitCode = 1;
      return;
    }
    const projects = await a.listProjects();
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
    if (isTTY()) {
      if (!(await pickAndDelete(a, project))) process.exitCode = 1;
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
  .action(async (ids: string[], opts: DeleteOpts) => {
    if (!(await runDelete(agent(), ids, opts))) process.exitCode = 1;
  });

program
  .command("trash")
  .description("Xem backup (các session đã xoá)")
  .option("--empty", "xoá vĩnh viễn toàn bộ backup")
  .option("--yes", "bỏ qua bước xác nhận")
  .action(async (opts) => {
    if (isTTY() && !opts.empty) {
      if (!(await runTrashInteractive(agent()))) process.exitCode = 1;
      return;
    }
    if (!(await runTrash(opts))) process.exitCode = 1;
  });

program
  .command("restore")
  .argument("<id>", "session id")
  .description("Khôi phục session từ backup")
  .action(async (id: string) => {
    if (!(await runRestore(agent(), id))) process.exitCode = 1;
  });

try {
  await program.parseAsync();
} finally {
  releasePromptIo(); // trả stdin/raw mode về bình thường để tiến trình thoát
}

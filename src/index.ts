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
import { t, type Key } from "./i18n.js";
import { initLang, runLanguage } from "./language.js";

// Phải chọn ngôn ngữ trước khi dựng lệnh: mô tả lệnh được dịch lúc khai báo.
await initLang(process.argv.slice(2));

const program = new Command();

// Tiêu đề trong help do commander tự sinh bằng tiếng Anh; dịch qua styleTitle.
// shortcut: thông báo lỗi cú pháp của commander ("unknown option"...) vẫn là tiếng Anh.
const TITLES: Record<string, Key> = {
  "Usage:": "help.usage", "Options:": "help.options", "Global Options:": "help.globalOptions",
  "Commands:": "help.commands", "Arguments:": "help.arguments",
};

program
  .configureHelp({ styleTitle: (s) => (TITLES[s] ? t(TITLES[s]) : s) })
  .helpOption("-h, --help", t("help.option"))
  .helpCommand("help [command]", t("help.command"))
  .name("msc")
  .description(t("app.description"))
  .version("0.0.1", "-V, --version", t("version.option"))
  .option("--agent <name>", t("opt.agent"), "claude")
  .action(async () => {
    if (!isTTY()) return program.help(); // không có terminal: chỉ in trợ giúp
    if (!(await runInteractive(agent()))) process.exitCode = 1;
  });

// Trước mỗi lệnh (không chạy với --help): hỏi dọn backup quá hạn.
program.hook("preAction", offerCleanExpired);

const agent = () => getAdapter(program.opts().agent);

program
  .command("projects")
  .description(t("cmd.projects"))
  .action(async () => {
    const a = agent();
    if (isTTY()) {
      if (!(await runInteractive(a))) process.exitCode = 1;
      return;
    }
    const projects = await a.listProjects();
    if (projects.length === 0) return console.log(t("list.noProjects"));
    for (const p of projects) {
      console.log(`${(p.path || `(${p.id})`).padEnd(50)} ${t("count.sessions", { n: p.sessionCount }).padStart(12)}  ${size(p.size).padStart(8)}  ${ago(p.modified)}`);
    }
  });

program
  .command("sessions")
  .argument("[project]", t("arg.project"))
  .description(t("cmd.sessions"))
  .action(async (arg?: string) => {
    const a = agent();
    const target = resolve(arg ?? process.cwd());
    const project = (await a.listProjects()).find((p) => p.path === target || p.id === arg);
    if (!project) {
      console.error(t("sessions.notFound", { p: arg ?? target }));
      process.exitCode = 1;
      return;
    }
    if (isTTY()) {
      if (!(await pickAndDelete(a, project))) process.exitCode = 1;
      return;
    }
    console.log(project.path || project.id);
    for (const s of await a.listSessions(project.id)) {
      const mark = s.running ? "  " + t("state.runningMark") : "";
      console.log(`  ${s.title.padEnd(50)} ${ago(s.modified).padEnd(15)} ${s.gitBranch.padEnd(12)} ${size(s.size).padStart(8)}${mark}`);
    }
  });

program
  .command("delete")
  .argument("<ids...>", t("arg.sessionIds"))
  .option("--dry-run", t("opt.dryRun"))
  .option("--permanent", t("opt.permanent"))
  .option("--yes", t("opt.yes"))
  .description(t("cmd.delete"))
  .action(async (ids: string[], opts: DeleteOpts) => {
    if (!(await runDelete(agent(), ids, opts))) process.exitCode = 1;
  });

program
  .command("trash")
  .description(t("cmd.trash"))
  .option("--empty", t("opt.empty"))
  .option("--yes", t("opt.yes"))
  .action(async (opts) => {
    if (isTTY() && !opts.empty) {
      if (!(await runTrashInteractive(agent()))) process.exitCode = 1;
      return;
    }
    if (!(await runTrash(opts))) process.exitCode = 1;
  });

program
  .command("restore")
  .argument("<id>", t("arg.sessionId"))
  .description(t("cmd.restore"))
  .action(async (id: string) => {
    if (!(await runRestore(agent(), id))) process.exitCode = 1;
  });

program
  .command("language")
  .argument("[lang]", t("arg.lang"))
  .description(t("cmd.language"))
  .action(async (lang?: string) => {
    if (!(await runLanguage(lang))) process.exitCode = 1;
  });

try {
  await program.parseAsync();
} finally {
  releasePromptIo(); // trả stdin/raw mode về bình thường để tiến trình thoát
}

#!/usr/bin/env node
import { Command } from "commander";

const program = new Command();

program
  .name("msc")
  .description("Xem và xoá session của AI coding agent (hiện: Claude Code)")
  .version("0.0.1")
  .option("--agent <name>", "agent cần quản lý", "claude");

const todo = (name: string) => () => {
  console.log(`msc ${name}: chưa làm (xem docs/architecture.md)`);
};

program.command("projects").description("Liệt kê project có session").action(todo("projects"));

program
  .command("sessions")
  .argument("[project]", "đường dẫn project (mặc định: thư mục hiện tại)")
  .description("Liệt kê session của project, chọn để xoá")
  .action(todo("sessions"));

program
  .command("delete")
  .argument("<ids...>", "session id")
  .option("--dry-run", "chỉ in, không xoá")
  .option("--permanent", "xoá vĩnh viễn, bỏ qua backup")
  .option("--yes", "bỏ qua bước xác nhận")
  .description("Xoá session")
  .action(todo("delete"));

program.command("trash").description("Xem backup").option("--empty", "xoá sạch backup").action(todo("trash"));
program.command("restore").argument("<id>").description("Khôi phục session từ backup").action(todo("restore"));

await program.parseAsync();

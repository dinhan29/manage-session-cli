import { cancel, isCancel, select } from "@clack/prompts";
import { runDelete } from "./delete.js";
import { ago, size } from "./format.js";
import { pickMany } from "./multipick.js";
import { promptIo } from "./prompt-io.js";
import type { AgentAdapter, Project } from "./types.js";

const ALL = "__all__";
export const isTTY = () => !!(process.stdin.isTTY && process.stdout.isTTY);
export async function pickProject(agent: AgentAdapter): Promise<Project | undefined> {
  const projects = await agent.listProjects();
  if (projects.length === 0) {
    console.log("Không có project nào.");
    return;
  }
  const choice = await select({
    ...promptIo(),
    message: "Chọn project (Esc để thoát):",
    options: projects.map((p) => ({
      value: p.id,
      label: p.path || `(${p.id})`,
      hint: `${p.sessionCount} session · ${size(p.size)} · ${ago(p.modified)}`,
    })),
  });
  if (isCancel(choice)) {
    cancel("Đã thoát.");
    return;
  }
  return projects.find((p) => p.id === choice);
}

// Danh sách session có ô chọn + gõ chữ để lọc. Chọn xong thì sang bước xoá, rồi quay lại danh sách (đã làm mới).
// Esc thoát vòng lặp (= lùi một bước ở luồng project -> session). Trả về false nếu có lỗi khi xoá.
export async function pickAndDelete(agent: AgentAdapter, project: Project): Promise<boolean> {
  let ok = true;
  for (;;) {
    const sessions = await agent.listSessions(project.id);
    if (sessions.length === 0) {
      console.log("Project này không có session nào.");
      return ok;
    }
    const byId = new Map(sessions.map((s) => [s.id, s]));
    const ids = await pickMany({
      ...promptIo(),
      message: `Session của ${project.path || project.id}`,
      maxItems: 12,
      allValue: ALL,
      // Giống `claude --resume`: tiêu đề một dòng, dòng dưới là "thời gian · branch · dung lượng".
      options: [
        { value: ALL, label: `Tất cả ${sessions.filter((s) => !s.running).length} session\n` },
        ...sessions.map((s) => ({
          value: s.id,
          // Mục bị khoá (đang chạy) được gạch ngang cả label; "\x1b[29m" ngay sau tên tắt gạch, nên chỉ gạch tên.
          label: `${s.title}${s.running ? "\x1b[29m" : ""}\n  ${[ago(s.modified), s.gitBranch, size(s.size), s.running ? "đang chạy" : ""].filter(Boolean).join(" · ")}\n`,
          disabled: s.running, // không cho chọn session đang chạy
        })),
      ],
      // Chỉ lọc theo tiêu đề và branch, không lọc theo dòng thông tin (gõ "m" không khớp mọi session vì "main"/"MB").
      filter: (search, option) => {
        if (option.value === ALL) return true;
        const s = byId.get(option.value);
        return !!s && `${s.title} ${s.gitBranch}`.toLowerCase().includes(search.toLowerCase());
      },
    });
    if (typeof ids === "symbol") return ok; // Esc / Ctrl+C: clack không phân biệt hai phím này
    const picked = ids.filter((id) => id !== ALL);
    if (picked.length === 0) continue; // chỉ còn mục "tất cả" mà không có session nào chọn được
    if (!(await runDelete(agent, picked, {}))) ok = false;
  }
}

// msc / msc projects: project -> session -> xoá. Esc ở danh sách session = về danh sách project; Esc ở danh sách project = thoát.
export async function runInteractive(agent: AgentAdapter): Promise<boolean> {
  let ok = true;
  for (;;) {
    const project = await pickProject(agent); // danh sách được làm mới mỗi lần quay lại
    if (!project) return ok;
    if (!(await pickAndDelete(agent, project))) ok = false;
  }
}

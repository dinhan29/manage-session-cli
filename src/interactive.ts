import { autocompleteMultiselect, cancel, isCancel, select } from "@clack/prompts";
import { runDelete } from "./delete.js";
import { ago, size } from "./format.js";
import type { AgentAdapter, Project } from "./types.js";

export const isTTY = () => !!(process.stdin.isTTY && process.stdout.isTTY);

export async function pickProject(agent: AgentAdapter): Promise<Project | undefined> {
  const projects = await agent.listProjects();
  if (projects.length === 0) {
    console.log("Không có project nào.");
    return;
  }
  const choice = await select({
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
    const ids = await autocompleteMultiselect({
      message: `Session của ${project.path || project.id} (gõ để lọc, Tab chọn, Enter xoá, Esc quay lại):`,
      placeholder: "Gõ để tìm...",
      maxItems: 12,
      options: sessions.map((s) => ({
        value: s.id,
        label: s.title,
        hint: [ago(s.modified), s.gitBranch, size(s.size), s.running ? "đang chạy" : ""].filter(Boolean).join(" · "),
        disabled: s.running, // không cho chọn session đang chạy
      })),
    });
    if (isCancel(ids)) return ok; // Esc / Ctrl+C: clack không phân biệt hai phím này
    if (ids.length === 0) {
      console.log("Chưa chọn session nào. Dùng Tab để chọn.");
      continue;
    }
    if (!(await runDelete(agent, ids, {}))) ok = false;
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

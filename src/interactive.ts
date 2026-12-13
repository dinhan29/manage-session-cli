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
    message: "Chọn project:",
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

// Danh sách session có ô chọn + gõ chữ để lọc; chọn xong thì sang bước xoá.
export async function pickAndDelete(agent: AgentAdapter, project: Project): Promise<boolean> {
  const sessions = await agent.listSessions(project.id);
  if (sessions.length === 0) {
    console.log("Project này không có session nào.");
    return true;
  }
  const ids = await autocompleteMultiselect({
    message: `Session của ${project.path || project.id} (gõ để lọc, Tab chọn, Enter xoá):`,
    placeholder: "Gõ để tìm...",
    maxItems: 12,
    options: sessions.map((s) => ({
      value: s.id,
      label: s.title,
      hint: [ago(s.modified), s.gitBranch, size(s.size), s.running ? "đang chạy" : ""].filter(Boolean).join(" · "),
      disabled: s.running, // không cho chọn session đang chạy
    })),
  });
  if (isCancel(ids)) {
    cancel("Đã thoát.");
    return true;
  }
  if (ids.length === 0) {
    console.log("Chưa chọn session nào.");
    return true;
  }
  return runDelete(agent, ids, {});
}

// msc (không tham số): project -> session -> xoá
export async function runInteractive(agent: AgentAdapter): Promise<boolean> {
  const project = await pickProject(agent);
  return project ? pickAndDelete(agent, project) : true;
}

import { cancel, isCancel, select } from "@clack/prompts";
import { runDelete } from "./delete.js";
import { ago, size } from "./format.js";
import { t } from "./i18n.js";
import { pickMany } from "./multipick.js";
import { promptIo } from "./prompt-io.js";
import type { AgentAdapter, Project } from "./types.js";

const ALL = "__all__";
export const isTTY = () => !!(process.stdin.isTTY && process.stdout.isTTY);
export async function pickProject(agent: AgentAdapter): Promise<Project | undefined> {
  const projects = await agent.listProjects();
  if (projects.length === 0) {
    console.log(t("list.noProjects"));
    return;
  }
  const choice = await select({
    ...promptIo(),
    message: t("pick.project"),
    options: projects.map((p) => ({
      value: p.id,
      label: p.path || `(${p.id})`,
      hint: `${t("count.sessions", { n: p.sessionCount })} · ${size(p.size)} · ${ago(p.modified)}`,
    })),
  });
  if (isCancel(choice)) {
    cancel(t("common.exited"));
    return;
  }
  return projects.find((p) => p.id === choice);
}

// Session list with checkboxes + type-to-filter. After selecting, go to the delete step, then return to the (refreshed) list.
// Esc leaves the loop (= one step back in the project -> session flow). Returns false if deleting failed.
export async function pickAndDelete(agent: AgentAdapter, project: Project): Promise<boolean> {
  let ok = true;
  for (;;) {
    const sessions = await agent.listSessions(project.id);
    if (sessions.length === 0) {
      console.log(t("list.noSessions"));
      return ok;
    }
    const byId = new Map(sessions.map((s) => [s.id, s]));
    const ids = await pickMany({
      ...promptIo(),
      message: t("pick.sessionsOf", { path: project.path || project.id }),
      maxItems: 12,
      allValue: ALL,
      // Like `claude --resume`: a one-line title, with "time · branch · size" on the line below.
      options: [
        { value: ALL, label: t("pick.all", { n: sessions.filter((s) => !s.running).length }) + "\n" },
        ...sessions.map((s) => ({
          value: s.id,
          // A locked (running) item is struck through across the whole label; "\x1b[29m" right after the name turns strikethrough off, so only the name is struck.
          label: `${s.title}\n  ${[ago(s.modified), s.gitBranch, size(s.size), s.running ? t("state.running") : ""].filter(Boolean).join(" · ")}\n`,
          disabled: s.running, // running sessions cannot be selected
        })),
      ],
      // Filter by title and branch only, not by the info line (typing "m" must not match every session because of "main"/"MB").
      filter: (search, option) => {
        if (option.value === ALL) return true;
        const s = byId.get(option.value);
        return !!s && `${s.title} ${s.gitBranch}`.toLowerCase().includes(search.toLowerCase());
      },
    });
    if (typeof ids === "symbol") return ok; // Esc / Ctrl+C: clack cannot tell these two keys apart
    const picked = ids.filter((id) => id !== ALL);
    if (picked.length === 0) continue; // only the "all" row was picked, no real session selected
    if (!(await runDelete(agent, picked, {}))) ok = false;
  }
}

// msc / msc projects: project -> session -> delete. Esc in the session list = back to the project list; Esc in the project list = exit.
export async function runInteractive(agent: AgentAdapter): Promise<boolean> {
  let ok = true;
  for (;;) {
    const project = await pickProject(agent); // the list is refreshed every time we come back
    if (!project) return ok;
    if (!(await pickAndDelete(agent, project))) ok = false;
  }
}

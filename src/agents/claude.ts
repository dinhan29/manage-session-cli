import { readdir, readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { AgentAdapter, Project, Session } from "../types.js";

const UUID_JSONL = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jsonl$/i;
const RUNNING_MS = 5 * 60 * 1000; // shortcut: đoán theo mtime, nâng cấp khi biết cách chính xác hơn

export const claudeRoot = () => process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude");

interface Parsed {
  cwd: string;
  gitBranch: string;
  title: string;
  hidden: boolean;
}

// Nội dung dòng "user" có thể là chuỗi hoặc mảng block.
function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((b) => (b && typeof b.text === "string" ? b.text : "")).join(" ");
  }
  return "";
}

// shortcut: đọc cả file vào bộ nhớ; nâng cấp lên đọc từng dòng nếu gặp file hàng trăm MB.
export function parseTranscript(raw: string): Parsed {
  let cwd = "";
  let gitBranch = "";
  let aiTitle = "";
  let customTitle = "";
  let firstPrompt = "";
  for (const line of raw.split("\n")) {
    if (!line) continue;
    // lọc rẻ trước khi JSON.parse
    const isUser = line.includes('"type":"user"');
    const isTitle = line.includes('-title"');
    if (!isUser && !isTitle && cwd) continue;
    let d: any;
    try {
      d = JSON.parse(line);
    } catch {
      continue; // dòng hỏng thì bỏ qua
    }
    if (!cwd && typeof d.cwd === "string") cwd = d.cwd;
    if (!gitBranch && typeof d.gitBranch === "string") gitBranch = d.gitBranch;
    if (d.type === "custom-title" && typeof d.customTitle === "string") customTitle = d.customTitle; // /rename
    if (d.type === "ai-title" && typeof d.aiTitle === "string") aiTitle = d.aiTitle;
    if (d.type === "user" && !firstPrompt && !d.isMeta) {
      const t = textOf(d.message?.content).trim();
      if (t && !t.startsWith("<")) firstPrompt = t; // bỏ /clear, caveat... (bắt đầu bằng thẻ)
    }
  }
  const oneLine = (s: string) => s.replace(/\s+/g, " ").slice(0, 80);
  return {
    cwd,
    gitBranch,
    title: customTitle || aiTitle || oneLine(firstPrompt) || "(không có tiêu đề)",
    hidden: firstPrompt.startsWith("/loop"), // Claude không hiện session /loop trong picker
  };
}

export function createClaudeAdapter(root = claudeRoot()): AgentAdapter {
  const projectsDir = join(root, "projects");

  async function sessionFiles(projectId: string): Promise<string[]> {
    try {
      return (await readdir(join(projectsDir, projectId))).filter((f) => UUID_JSONL.test(f));
    } catch {
      return [];
    }
  }

  async function listSessions(projectId: string): Promise<Session[]> {
    const out: Session[] = [];
    for (const f of await sessionFiles(projectId)) {
      const file = join(projectsDir, projectId, f);
      try {
        const [st, raw] = await Promise.all([stat(file), readFile(file, "utf8")]);
        const p = parseTranscript(raw);
        if (p.hidden) continue;
        out.push({
          id: f.slice(0, -".jsonl".length),
          projectId,
          title: p.title,
          gitBranch: p.gitBranch,
          modified: st.mtime,
          size: st.size, // shortcut: chưa cộng thư mục phụ <id>/
          running: Date.now() - st.mtimeMs < RUNNING_MS,
        });
      } catch {
        continue; // file đọc lỗi thì bỏ qua
      }
    }
    return out.sort((a, b) => b.modified.getTime() - a.modified.getTime());
  }

  async function listProjects(): Promise<Project[]> {
    let dirs: string[];
    try {
      dirs = await readdir(projectsDir);
    } catch {
      return [];
    }
    const out: Project[] = [];
    for (const id of dirs) {
      const files = await sessionFiles(id);
      if (files.length === 0) continue; // ví dụ thư mục chỉ có memory/
      let size = 0;
      let modified = new Date(0);
      let path = "";
      for (const f of files) {
        const file = join(projectsDir, id, f);
        const st = await stat(file);
        size += st.size;
        if (st.mtime > modified) modified = st.mtime;
        if (!path) path = parseTranscript(await readFile(file, "utf8")).cwd;
      }
      out.push({ id, path, sessionCount: files.length, size, modified });
    }
    return out.sort((a, b) => b.modified.getTime() - a.modified.getTime());
  }

  return { name: "claude", listProjects, listSessions };
}

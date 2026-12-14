import { open, readdir, readFile, stat } from "node:fs/promises";
import { assertInside, pathSize } from "../fsutil.js";
import { homedir } from "node:os";
import { join } from "node:path";
import type { AgentAdapter, DeletePlan, PlanItem, Project, Session } from "../types.js";

const UUID_JSONL = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jsonl$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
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

// Lệnh slash được lưu dạng <command-name>/x</command-name>...<command-args>y</command-args>.
// `claude --resume` chỉ hiện tên lệnh (ví dụ "/clear"), không hiện tham số.
function commandOf(text: string): string {
  return /<command-name>\s*([^<]*?)\s*<\/command-name>/.exec(text)?.[1] ?? "";
}

// shortcut: đọc cả file vào bộ nhớ; nâng cấp lên đọc từng dòng nếu gặp file hàng trăm MB.
export function parseTranscript(raw: string): Parsed {
  let cwd = "";
  let gitBranch = "";
  let aiTitle = "";
  let customTitle = "";
  let firstPrompt = "";
  let firstCommand = "";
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
      else if (!firstCommand) firstCommand = commandOf(t);
    }
  }
  const oneLine = (s: string) => s.replace(/\s+/g, " ").slice(0, 80);
  return {
    cwd,
    gitBranch,
    title: customTitle || aiTitle || oneLine(firstPrompt) || oneLine(firstCommand) || "(không có tiêu đề)",
    hidden: firstPrompt.startsWith("/loop"), // Claude không hiện session /loop trong picker
  };
}

const HEAD_BYTES = 256 * 1024;

// cwd nằm ở những dòng đầu; chỉ đọc phần đầu file thay vì cả file (có thể hàng chục MB).
async function readCwd(file: string): Promise<string> {
  const fh = await open(file, "r");
  try {
    const buf = Buffer.alloc(HEAD_BYTES);
    const { bytesRead } = await fh.read(buf, 0, HEAD_BYTES, 0);
    const lines = buf.toString("utf8", 0, bytesRead).split("\n");
    if (bytesRead === HEAD_BYTES) lines.pop(); // dòng cuối có thể bị cắt dở
    for (const line of lines) {
      if (!line.includes('"cwd"')) continue;
      try {
        const d = JSON.parse(line);
        if (typeof d.cwd === "string") return d.cwd;
      } catch {
        /* dòng hỏng thì bỏ qua */
      }
    }
    if (bytesRead < HEAD_BYTES) return "";
  } finally {
    await fh.close();
  }
  return parseTranscript(await readFile(file, "utf8")).cwd; // hiếm: cwd nằm sau 256KB
}

// Chạy song song tối đa `limit` tác vụ, giữ nguyên thứ tự kết quả.
async function mapLimit<T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

const CONCURRENCY = 8;

export function createClaudeAdapter(root = claudeRoot()): AgentAdapter {
  const projectsDir = join(root, "projects");

  async function sessionFiles(projectId: string): Promise<string[]> {
    try {
      return (await readdir(join(projectsDir, projectId))).filter((f) => UUID_JSONL.test(f));
    } catch {
      return [];
    }
  }

  // Cache theo (mtime, size): quay lại danh sách không phải parse lại file không đổi.
  const cache = new Map<string, { key: string; p: Parsed }>();

  async function loadSession(projectId: string, f: string): Promise<{ session: Session; cwd: string; hidden: boolean } | null> {
    const file = join(projectsDir, projectId, f);
    try {
      const st = await stat(file);
      const key = `${st.mtimeMs}:${st.size}`;
      let hit = cache.get(file);
      if (!hit || hit.key !== key) {
        hit = { key, p: parseTranscript(await readFile(file, "utf8")) };
        cache.set(file, hit);
      }
      const p = hit.p;
      const session: Session = {
        id: f.slice(0, -".jsonl".length),
        projectId,
        title: p.title,
        gitBranch: p.gitBranch,
        modified: st.mtime,
        size: st.size, // shortcut: chưa cộng thư mục phụ <id>/
        running: Date.now() - st.mtimeMs < RUNNING_MS,
      };
      return { session, cwd: p.cwd, hidden: p.hidden };
    } catch {
      return null; // file đọc lỗi thì bỏ qua
    }
  }

  async function listSessions(projectId: string): Promise<Session[]> {
    const loaded = await mapLimit(await sessionFiles(projectId), CONCURRENCY, (f) => loadSession(projectId, f));
    const out = loaded.flatMap((r) => (r && !r.hidden ? [r.session] : []));
    return out.sort((a, b) => b.modified.getTime() - a.modified.getTime());
  }

  async function planDelete(id: string): Promise<DeletePlan> {
    if (!UUID.test(id)) throw new Error(`Session id không hợp lệ: ${id}`);
    let projectId = "";
    try {
      for (const p of await readdir(projectsDir)) {
        if ((await sessionFiles(p)).includes(`${id}.jsonl`)) {
          projectId = p;
          break;
        }
      }
    } catch {
      /* chưa có thư mục projects */
    }
    if (!projectId) throw new Error(`Không tìm thấy session: ${id}`);
    const loaded = await loadSession(projectId, `${id}.jsonl`);
    if (!loaded) throw new Error(`Không đọc được session: ${id}`);

    // Theo docs/claude-storage.md. Mục nào không tồn tại thì bỏ qua.
    const pdir = join(projectsDir, projectId);
    const candidates = [
      join(pdir, `${id}.jsonl`),
      join(pdir, id), // subagents/, tool-results/, mcp-tasks/, custom-title.json
      ...(await readdir(pdir))
        .filter((f) => f.startsWith(`${id}.orphaned-`) || f.startsWith(`${id}.jsonl.superseded-`))
        .map((f) => join(pdir, f)),
      join(root, "file-history", id),
      join(root, "session-env", id),
      join(root, "debug", `${id}.txt`),
      join(root, "image-cache", id),
      join(root, "uploads", id),
      join(root, "dev-mods", id),
    ];
    const items: PlanItem[] = [];
    for (const path of candidates) {
      assertInside(root, path);
      const size = await pathSize(path);
      if (size !== null) items.push({ path, size });
    }
    return { root, session: loaded.session, projectPath: loaded.cwd, items };
  }

  async function listProjects(): Promise<Project[]> {
    let dirs: string[];
    try {
      dirs = await readdir(projectsDir);
    } catch {
      return [];
    }
    const results = await mapLimit(dirs, CONCURRENCY, async (id): Promise<Project | null> => {
      const files = await sessionFiles(id);
      if (files.length === 0) return null; // ví dụ thư mục chỉ có memory/
      let size = 0;
      let modified = new Date(0);
      let path = "";
      for (const f of files) {
        const file = join(projectsDir, id, f);
        const st = await stat(file);
        size += st.size;
        if (st.mtime > modified) modified = st.mtime;
        if (!path) path = await readCwd(file);
      }
      return { id, path, sessionCount: files.length, size, modified };
    });
    const out = results.filter((x): x is Project => x !== null);
    return out.sort((a, b) => b.modified.getTime() - a.modified.getTime());
  }

  return { name: "claude", root, listProjects, listSessions, planDelete };
}

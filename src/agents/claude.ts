import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { open, readdir, readFile, stat } from "node:fs/promises";
import { assertInside, pathSize } from "../fsutil.js";
import { homedir } from "node:os";
import { t } from "../i18n.js";
import { join } from "node:path";
import type { AgentAdapter, DeletePlan, PlanItem, Project, Session } from "../types.js";

const UUID_JSONL = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jsonl$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RUNNING_MS = 5 * 60 * 1000; // only used when <root>/sessions is absent (old Claude versions)

export const claudeRoot = () => process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude");

interface Parsed {
  cwd: string;
  gitBranch: string;
  title: string;
  hidden: boolean;
}

// The content of a "user" line may be a string or an array of blocks.
function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((b) => (b && typeof b.text === "string" ? b.text : "")).join(" ");
  }
  return "";
}

// A slash command is stored as <command-name>/x</command-name>...<command-args>y</command-args>.
// `claude --resume` shows only the command name (e.g. "/clear"), not the arguments.
function commandOf(text: string): string {
  return /<command-name>\s*([^<]*?)\s*<\/command-name>/.exec(text)?.[1] ?? "";
}

// Line-by-line accumulator: lets a file be parsed as a stream, so memory does not grow with file size.
function createParser() {
  let cwd = "";
  let gitBranch = "";
  let aiTitle = "";
  let customTitle = "";
  let firstPrompt = "";
  let firstCommand = "";
  return {
    push(line: string) {
      if (!line) return;
      // cheap filter before JSON.parse
      const isUser = line.includes('"type":"user"');
      const isTitle = line.includes('-title"');
      if (!isUser && !isTitle && cwd) return;
      let d: any;
      try {
        d = JSON.parse(line);
      } catch {
        return; // skip corrupt lines
      }
      if (!cwd && typeof d.cwd === "string") cwd = d.cwd;
      if (!gitBranch && typeof d.gitBranch === "string") gitBranch = d.gitBranch;
      if (d.type === "custom-title" && typeof d.customTitle === "string") customTitle = d.customTitle; // /rename
      if (d.type === "ai-title" && typeof d.aiTitle === "string") aiTitle = d.aiTitle;
      if (d.type === "user" && !firstPrompt && !d.isMeta) {
        const t = textOf(d.message?.content).trim();
        if (t && !t.startsWith("<")) firstPrompt = t; // skip /clear, caveat... (they start with a tag)
        else if (!firstCommand) firstCommand = commandOf(t);
      }
    },
    result(): Parsed {
      const oneLine = (s: string) => s.replace(/\s+/g, " ").slice(0, 80);
      return {
        cwd,
        gitBranch,
        title: customTitle || aiTitle || oneLine(firstPrompt) || oneLine(firstCommand) || t("session.noTitle"),
        hidden: firstPrompt.startsWith("/loop"), // Claude does not show /loop sessions in its picker
      };
    },
  };
}

export function parseTranscript(raw: string): Parsed {
  const p = createParser();
  for (const line of raw.split("\n")) p.push(line);
  return p.result();
}

const SMALL_FILE = 1024 * 1024;

// Small files: one read (fastest). Large files: stream line by line (constant memory, even for hundreds of MB).
async function parseFile(file: string): Promise<Parsed> {
  if ((await stat(file)).size <= SMALL_FILE) return parseTranscript(await readFile(file, "utf8"));
  const p = createParser();
  const rl = createInterface({ input: createReadStream(file, { encoding: "utf8" }), crlfDelay: Infinity });
  for await (const line of rl) p.push(line);
  return p.result();
}

const HEAD_BYTES = 256 * 1024;

// cwd is on the first lines; read only the head of the file instead of all of it (can be tens of MB).
async function readCwd(file: string): Promise<string> {
  const fh = await open(file, "r");
  try {
    const buf = Buffer.alloc(HEAD_BYTES);
    const { bytesRead } = await fh.read(buf, 0, HEAD_BYTES, 0);
    const lines = buf.toString("utf8", 0, bytesRead).split("\n");
    if (bytesRead === HEAD_BYTES) lines.pop(); // the last line may be cut off
    for (const line of lines) {
      if (!line.includes('"cwd"')) continue;
      try {
        const d = JSON.parse(line);
        if (typeof d.cwd === "string") return d.cwd;
      } catch {
        /* skip corrupt lines */
      }
    }
    if (bytesRead < HEAD_BYTES) return "";
  } finally {
    await fh.close();
  }
  return (await parseFile(file)).cwd; // rare: cwd is after the first 256KB
}

// Running sessions per Claude's registry: <root>/sessions/<pid>.json with a sessionId + a live pid.
// Returns null if there is no sessions folder (old version) -> fall back to mtime.
// shortcut: procStart is not compared, so a pid reused after a crash may be wrongly reported as "running" (safe, only an extra lock).
async function liveSessionIds(root: string): Promise<Set<string> | null> {
  let files: string[];
  try {
    files = await readdir(join(root, "sessions"));
  } catch {
    return null;
  }
  const live = new Set<string>();
  for (const f of files.filter((f) => f.endsWith(".json"))) {
    try {
      const { pid, sessionId } = JSON.parse(await readFile(join(root, "sessions", f), "utf8"));
      if (typeof sessionId !== "string" || !Number.isInteger(pid)) continue;
      try {
        process.kill(pid, 0); // signal 0 = only check that the process exists
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EPERM") continue; // ESRCH = already dead
      }
      live.add(sessionId);
    } catch {
      /* skip corrupt files */
    }
  }
  return live;
}

// Run up to `limit` tasks in parallel, keeping the result order.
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

  // Cache by (mtime, size): going back to the list does not re-parse unchanged files.
  const cache = new Map<string, { key: string; p: Parsed }>();

  async function loadSession(projectId: string, f: string, live: Set<string> | null): Promise<{ session: Session; cwd: string; hidden: boolean } | null> {
    const file = join(projectsDir, projectId, f);
    try {
      const st = await stat(file);
      const key = `${st.mtimeMs}:${st.size}`;
      let hit = cache.get(file);
      if (!hit || hit.key !== key) {
        hit = { key, p: await parseFile(file) };
        cache.set(file, hit);
      }
      const p = hit.p;
      const session: Session = {
        id: f.slice(0, -".jsonl".length),
        projectId,
        title: p.title,
        gitBranch: p.gitBranch,
        modified: st.mtime,
        size: st.size, // shortcut: the side folder <id>/ is not added yet
        running: live ? live.has(f.slice(0, -".jsonl".length)) : Date.now() - st.mtimeMs < RUNNING_MS,
      };
      return { session, cwd: p.cwd, hidden: p.hidden };
    } catch {
      return null; // skip files that fail to read
    }
  }

  async function listSessions(projectId: string): Promise<Session[]> {
    const live = await liveSessionIds(root);
    const loaded = await mapLimit(await sessionFiles(projectId), CONCURRENCY, (f) => loadSession(projectId, f, live));
    const out = loaded.flatMap((r) => (r && !r.hidden ? [r.session] : []));
    return out.sort((a, b) => b.modified.getTime() - a.modified.getTime());
  }

  async function planDelete(id: string): Promise<DeletePlan> {
    if (!UUID.test(id)) throw new Error(t("agent.invalidId", { id }));
    let projectId = "";
    try {
      for (const p of await readdir(projectsDir)) {
        if ((await sessionFiles(p)).includes(`${id}.jsonl`)) {
          projectId = p;
          break;
        }
      }
    } catch {
      /* no projects folder yet */
    }
    if (!projectId) throw new Error(t("agent.notFound", { id }));
    const loaded = await loadSession(projectId, `${id}.jsonl`, await liveSessionIds(root));
    if (!loaded) throw new Error(t("agent.unreadable", { id }));

    // Per docs/eng/claude-storage.md. Items that do not exist are skipped.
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
      if (files.length === 0) return null; // e.g. a folder that only has memory/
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

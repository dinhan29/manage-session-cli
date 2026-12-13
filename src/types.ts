export interface Project {
  id: string; // tên thư mục trong <root>/projects/
  path: string; // đường dẫn thật (từ cwd trong .jsonl); rỗng nếu không đọc được
  sessionCount: number;
  size: number; // bytes
  modified: Date; // mtime mới nhất
}

export interface Session {
  id: string;
  projectId: string;
  title: string;
  gitBranch: string;
  modified: Date;
  size: number; // bytes
  running: boolean;
}

export interface AgentAdapter {
  name: string;
  listProjects(): Promise<Project[]>;
  listSessions(projectId: string): Promise<Session[]>;
}

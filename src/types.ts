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

export interface PlanItem {
  path: string; // đường dẫn tuyệt đối, đã kiểm tra nằm dưới root
  size: number;
}

export interface DeletePlan {
  root: string;
  session: Session;
  projectPath: string;
  items: PlanItem[]; // chỉ gồm mục tồn tại
}

export interface AgentAdapter {
  name: string;
  root: string; // thư mục gốc dữ liệu của agent
  listProjects(): Promise<Project[]>;
  listSessions(projectId: string): Promise<Session[]>;
  planDelete(sessionId: string): Promise<DeletePlan>; // throw nếu id sai / không tìm thấy
}

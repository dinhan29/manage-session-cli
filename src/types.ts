export interface Project {
  id: string; // folder name under <root>/projects/
  path: string; // real path (from cwd in the .jsonl); empty if unreadable
  sessionCount: number;
  size: number; // bytes
  modified: Date; // latest mtime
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
  path: string; // absolute path, checked to be under root
  size: number;
}

export interface DeletePlan {
  root: string;
  session: Session;
  projectPath: string;
  items: PlanItem[]; // only items that exist
}

export interface AgentAdapter {
  name: string;
  root: string; // the agent's data root folder
  listProjects(): Promise<Project[]>;
  listSessions(projectId: string): Promise<Session[]>;
  planDelete(sessionId: string): Promise<DeletePlan>; // throws if the id is invalid / not found
}

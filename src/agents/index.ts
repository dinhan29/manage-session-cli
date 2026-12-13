import type { AgentAdapter } from "../types.js";
import { createClaudeAdapter } from "./claude.js";

const adapters: Record<string, () => AgentAdapter> = {
  claude: () => createClaudeAdapter(),
};

export function getAdapter(name: string): AgentAdapter {
  const make = adapters[name];
  if (!make) throw new Error(`Chưa hỗ trợ agent "${name}". Hỗ trợ: ${Object.keys(adapters).join(", ")}`);
  return make();
}

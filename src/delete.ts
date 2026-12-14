import { cancel, confirm, isCancel, select } from "@clack/prompts";
import { relative } from "node:path";
import { ago, size } from "./format.js";
import { promptIo } from "./prompt-io.js";
import { KEEP_DAYS, deletePermanently, moveToTrash } from "./trash.js";
import type { AgentAdapter, DeletePlan } from "./types.js";

export interface DeleteOpts {
  dryRun?: boolean;
  permanent?: boolean;
  yes?: boolean;
}

const total = (p: DeletePlan) => p.items.reduce((n, it) => n + it.size, 0);

function show(plan: DeletePlan): void {
  const { session } = plan;
  console.log(`${session.id}  "${session.title}"  (${plan.projectPath || session.projectId})  ${ago(session.modified)}`);
  for (const it of plan.items) console.log(`  ${relative(plan.root, it.path).padEnd(90)} ${size(it.size).padStart(8)}`);
  console.log(`  Tổng: ${plan.items.length} mục, ${size(total(plan))}`);
}

// Trả về true nếu thành công hoặc người dùng huỷ; false nếu có lỗi (để đặt exit code).
export async function runDelete(agent: AgentAdapter, ids: string[], opts: DeleteOpts): Promise<boolean> {
  let ok = true;
  const plans: DeletePlan[] = [];
  for (const id of ids) {
    try {
      const plan = await agent.planDelete(id);
      show(plan);
      if (plan.session.running) {
        console.log("  Bỏ qua: session có vẻ đang chạy, không xoá.");
        ok = false;
      } else plans.push(plan);
    } catch (e) {
      console.error(`${id}: ${(e as Error).message}`);
      ok = false;
    }
  }
  if (plans.length === 0) return ok;
  if (opts.dryRun) {
    console.log("\n--dry-run: chưa xoá gì.");
    return ok;
  }

  const bytes = plans.reduce((n, p) => n + total(p), 0);
  let permanent = !!opts.permanent;
  if (!opts.yes) {
    if (!process.stdin.isTTY) {
      console.error("Không có terminal để hỏi xác nhận. Thêm --yes nếu chắc chắn.");
      return false;
    }
    console.log("");
    if (!permanent) {
      const choice = await select({
        ...promptIo(),
        message: `Xoá ${plans.length} session (${size(bytes)}). Chọn cách xoá:`,
        initialValue: "backup",
        options: [
          { value: "backup", label: "Chuyển vào backup", hint: `khôi phục được trong ${KEEP_DAYS} ngày` },
          { value: "permanent", label: "Xoá vĩnh viễn", hint: "KHÔNG khôi phục được" },
          { value: "cancel", label: "Huỷ" },
        ],
      });
      if (isCancel(choice) || choice === "cancel") {
        cancel("Đã huỷ.");
        return ok;
      }
      permanent = choice === "permanent";
    }
    if (permanent) {
      const sure = await confirm({
        ...promptIo(),
        message: `Xoá VĨNH VIỄN ${plans.length} session (${size(bytes)})? Không thể hoàn tác.`,
        initialValue: false,
      });
      if (isCancel(sure) || !sure) {
        cancel("Đã huỷ.");
        return ok;
      }
    }
  }

  for (const plan of plans) {
    try {
      if (permanent) {
        await deletePermanently(plan);
        console.log(`Đã xoá vĩnh viễn: ${plan.session.id}`);
      } else {
        await moveToTrash(plan, agent.name);
        console.log(`Đã chuyển vào backup: ${plan.session.id}  (khôi phục: msc restore ${plan.session.id})`);
      }
    } catch (e) {
      console.error(`${plan.session.id}: lỗi khi xoá: ${(e as Error).message}`);
      ok = false;
    }
  }
  return ok;
}

import { cancel, confirm, isCancel, select } from "@clack/prompts";
import { relative } from "node:path";
import { ago, size } from "./format.js";
import { t } from "./i18n.js";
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
  console.log("  " + t("delete.total", { n: plan.items.length, size: size(total(plan)) }));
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
        console.log("  " + t("delete.skipRunning"));
        ok = false;
      } else plans.push(plan);
    } catch (e) {
      console.error(`${id}: ${(e as Error).message}`);
      ok = false;
    }
  }
  if (plans.length === 0) return ok;
  if (opts.dryRun) {
    console.log("\n" + t("delete.dryRun"));
    return ok;
  }

  const bytes = plans.reduce((n, p) => n + total(p), 0);
  let permanent = !!opts.permanent;
  if (!opts.yes) {
    if (!process.stdin.isTTY) {
      console.error(t("common.noTty"));
      return false;
    }
    console.log("");
    if (!permanent) {
      const choice = await select({
        ...promptIo(),
        message: t("delete.chooseHow", { n: plans.length, size: size(bytes) }),
        initialValue: "backup",
        options: [
          { value: "backup", label: t("delete.toBackup"), hint: t("delete.toBackupHint", { days: KEEP_DAYS }) },
          { value: "permanent", label: t("delete.permanent"), hint: t("delete.permanentHint") },
          { value: "cancel", label: t("delete.cancel") },
        ],
      });
      if (isCancel(choice) || choice === "cancel") {
        cancel(t("common.cancelled"));
        return ok;
      }
      permanent = choice === "permanent";
    }
    if (permanent) {
      const sure = await confirm({
        ...promptIo(),
        message: t("delete.confirmPermanent", { n: plans.length, size: size(bytes) }),
        initialValue: false,
      });
      if (isCancel(sure) || !sure) {
        cancel(t("common.cancelled"));
        return ok;
      }
    }
  }

  for (const plan of plans) {
    try {
      if (permanent) {
        await deletePermanently(plan);
        console.log(t("delete.donePermanent", { id: plan.session.id }));
      } else {
        await moveToTrash(plan, agent.name);
        console.log(t("delete.doneBackup", { id: plan.session.id }));
      }
    } catch (e) {
      console.error(t("delete.error", { id: plan.session.id, msg: (e as Error).message }));
      ok = false;
    }
  }
  return ok;
}

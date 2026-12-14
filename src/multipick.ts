import { AutocompletePrompt } from "@clack/core";
import { S_BAR, S_BAR_END, S_CHECKBOX_INACTIVE, S_CHECKBOX_SELECTED, limitOptions, symbol } from "@clack/prompts";
import { styleText } from "node:util";

export interface PickOption {
  value: string;
  label: string;
  disabled?: boolean; // không cho chọn, hiển thị gạch ngang
}

// Giống autocompleteMultiselect của clack, thêm một mục "chọn tất cả" (value = allValue) đồng bộ hai chiều:
// - chọn mục "tất cả" -> tick hết; bỏ tick nó (khi đang tick đủ) -> bỏ hết;
// - tick đủ từng mục -> mục "tất cả" tự tick; bỏ một mục -> mục "tất cả" tự bỏ tick.
// Trả về mảng value đã chọn (có thể gồm allValue), hoặc Symbol huỷ (dùng isCancel).
export function pickMany(opts: {
  message: string;
  options: PickOption[]; // gồm cả mục allValue
  allValue: string;
  filter: (search: string, option: PickOption) => boolean;
  input?: NodeJS.ReadableStream;
  maxItems?: number;
}): Promise<string[] | symbol> {
  const { allValue } = opts;
  const itemValues = opts.options.filter((o) => o.value !== allValue && !o.disabled).map((o) => o.value);
  const placeholder = "Gõ để tìm...";

  const prompt: AutocompletePrompt<PickOption> = new AutocompletePrompt<PickOption>({
    options: opts.options,
    multiple: true,
    filter: opts.filter,
    // Enter khi chưa tick gì: chặn submit, giữ nguyên màn hình (render không hiện lỗi).
    validate: () => (prompt.selectedValues.length === 0 ? " " : undefined),
    input: opts.input as never,
    render() {
      const bar = styleText("gray", S_BAR);
      const head = `${bar}\n${symbol(this.state)}  ${opts.message}\n`;
      const typed = this.userInput;
      const shown = this.isNavigating || typed === "" ? styleText("dim", typed === "" ? placeholder : typed) : this.userInputWithCursor;
      const matches = this.filteredOptions.length !== this.options.length ? styleText("dim", ` (${this.filteredOptions.length} kết quả)`) : "";
      if (this.state === "submit") return `${head}${bar}  ${styleText("dim", `${this.selectedValues.filter((v) => v !== allValue).length} session đã chọn`)}`;
      if (this.state === "cancel") return `${head}${bar}  ${styleText(["strikethrough", "dim"], typed)}`;
      const color = "cyan";
      const pre = `${styleText(color, S_BAR)}  `;
      const top = [...`${head}${styleText(color, S_BAR)}`.split("\n"), `${pre}${styleText("dim", "Tìm:")} ${shown}${matches}`];
      if (this.filteredOptions.length === 0 && typed) top.push(`${pre}${styleText("yellow", "Không có kết quả")}`);
      const picked = this.selectedValues.filter((v) => v !== allValue).length;
      const count = picked > 0 ? [`${pre}${styleText("green", `Đã chọn ${picked}/${itemValues.length}`)}`] : [];
      const foot = [...count, `${pre}${styleText("dim", "↑/↓ di chuyển • Tab/Space chọn • Enter chọn hành động • Esc quay lại")}`, styleText(color, S_BAR_END)];
      const list = limitOptions({
        cursor: this.cursor,
        options: this.filteredOptions,
        maxItems: opts.maxItems,
        rowPadding: top.length + foot.length,
        style: (o: PickOption, active: boolean) => {
          if (o.disabled) return `${styleText("gray", S_CHECKBOX_INACTIVE)} ${styleText(["strikethrough", "gray"], o.label)}`;
          const box = this.selectedValues.includes(o.value) ? styleText("green", S_CHECKBOX_SELECTED) : styleText("dim", S_CHECKBOX_INACTIVE);
          return active ? `${box} ${o.label}` : `${box} ${styleText("dim", o.label)}`;
        },
      });
      return [...top, ...list.map((l) => `${pre}${l}`), ...foot].join("\n");
    },
  });

  // Ghi đè cách bật/tắt để đồng bộ mục "tất cả".
  prompt.toggleSelected = (value: string) => {
    if (value !== allValue && !itemValues.includes(value)) return; // mục bị khoá
    const cur = new Set(prompt.selectedValues as string[]);
    if (value === allValue) {
      const full = itemValues.every((v) => cur.has(v));
      prompt.selectedValues = full ? [] : [allValue, ...itemValues];
      return;
    }
    if (cur.has(value)) cur.delete(value);
    else cur.add(value);
    cur.delete(allValue);
    if (itemValues.every((v) => cur.has(v))) cur.add(allValue);
    prompt.selectedValues = [...cur];
  };

  return prompt.prompt() as Promise<string[] | symbol>;
}

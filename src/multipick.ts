import { AutocompletePrompt } from "@clack/core";
import { S_BAR, S_BAR_END, S_CHECKBOX_INACTIVE, S_CHECKBOX_SELECTED, limitOptions, symbol } from "@clack/prompts";
import { styleText } from "node:util";
import { t } from "./i18n.js";

export interface PickOption {
  value: string;
  label: string;
  disabled?: boolean; // cannot be selected, shown struck through
}

// Like clack's autocompleteMultiselect, plus an "all" row (value = allValue) synced both ways:
// - tick the "all" row -> tick everything; untick it (while all are ticked) -> untick everything;
// - tick every item -> the "all" row ticks itself; untick one item -> the "all" row unticks.
// Returns the array of selected values (may include allValue), or the cancel Symbol (use isCancel).
export function pickMany(opts: {
  message: string;
  options: PickOption[]; // includes the allValue row
  allValue: string;
  filter: (search: string, option: PickOption) => boolean;
  input?: NodeJS.ReadableStream;
  maxItems?: number;
}): Promise<string[] | symbol> {
  const { allValue } = opts;
  const itemValues = opts.options.filter((o) => o.value !== allValue && !o.disabled).map((o) => o.value);

  const prompt: AutocompletePrompt<PickOption> = new AutocompletePrompt<PickOption>({
    options: opts.options,
    multiple: true,
    filter: opts.filter,
    // Enter with nothing ticked: block submit, keep the screen as is (render shows no error).
    validate: () => (prompt.selectedValues.length === 0 ? " " : undefined),
    input: opts.input as never,
    render() {
      const bar = styleText("gray", S_BAR);
      const head = `${bar}\n${symbol(this.state)}  ${opts.message}\n`;
      const typed = this.userInput;
      const shown = this.isNavigating || typed === "" ? styleText("dim", typed === "" ? t("pick.search") : typed) : this.userInputWithCursor;
      const matches = this.filteredOptions.length !== this.options.length ? styleText("dim", ` (${t("pick.results", { n: this.filteredOptions.length })})`) : "";
      if (this.state === "submit") return `${head}${bar}  ${styleText("dim", t("pick.selected", { n: this.selectedValues.filter((v) => v !== allValue).length }))}`;
      if (this.state === "cancel") return `${head}${bar}  ${styleText(["strikethrough", "dim"], typed)}`;
      const color = "cyan";
      const pre = `${styleText(color, S_BAR)}  `;
      const top = [...`${head}${styleText(color, S_BAR)}`.split("\n"), `${pre}${styleText("dim", t("pick.searchLabel"))} ${shown}${matches}`];
      if (this.filteredOptions.length === 0 && typed) top.push(`${pre}${styleText("yellow", t("pick.noResults"))}`);
      const picked = this.selectedValues.filter((v) => v !== allValue).length;
      const count = picked > 0 ? [`${pre}${styleText("green", t("pick.count", { n: picked, total: itemValues.length }))}`] : [];
      const foot = [...count, `${pre}${styleText("dim", t("pick.hint"))}`, styleText(color, S_BAR_END)];
      const list = limitOptions({
        cursor: this.cursor,
        options: this.filteredOptions,
        maxItems: opts.maxItems,
        rowPadding: top.length + foot.length,
        style: (o: PickOption, active: boolean) => {
          if (o.disabled) return `${styleText("gray", S_CHECKBOX_INACTIVE)} ${o.label.split("\n").map((l, i) => styleText(i === 0 ? ["strikethrough", "gray"] : "gray", l)).join("\n")}`;
          const box = this.selectedValues.includes(o.value) ? styleText("green", S_CHECKBOX_SELECTED) : styleText("dim", S_CHECKBOX_INACTIVE);
          return active ? `${box} ${o.label}` : `${box} ${styleText("dim", o.label)}`;
        },
      });
      return [...top, ...list.map((l) => `${pre}${l}`), ...foot].join("\n");
    },
  });

  // Override toggling to keep the "all" row in sync.
  prompt.toggleSelected = (value: string) => {
    if (value !== allValue && !itemValues.includes(value)) return; // locked item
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

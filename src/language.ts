import { isCancel, select } from "@clack/prompts";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { isTTY } from "./interactive.js";
import { LANGS, getLang, isLang, setLang, t, type Lang } from "./i18n.js";
import { promptIo } from "./prompt-io.js";

export const configDir = () => process.env.MSC_CONFIG_DIR ?? join(homedir(), ".msc");
const configFile = () => join(configDir(), "config.json");

async function readSaved(): Promise<Lang | undefined> {
  try {
    const { language } = JSON.parse(await readFile(configFile(), "utf8"));
    return isLang(language) ? language : undefined;
  } catch {
    return undefined; // missing or corrupt counts as not chosen
  }
}

async function save(language: Lang): Promise<void> {
  await mkdir(configDir(), { recursive: true });
  await writeFile(configFile(), JSON.stringify({ language }, null, 2)); // shortcut: overwrites the whole file, change this when other settings are added
}

const pick = (message: string, initialValue: Lang) =>
  select({ ...promptIo(), message, initialValue, options: (Object.keys(LANGS) as Lang[]).map((l) => ({ value: l, label: LANGS[l] })) });

// Order: MSC_LANG, config file, ask on first run (only with a terminal), default EN.
// Do not ask for --help / --version / `msc language`, or without a terminal (scripts must not hang).
export async function initLang(argv: string[]): Promise<void> {
  if (isLang(process.env.MSC_LANG)) return setLang(process.env.MSC_LANG);
  const saved = await readSaved();
  if (saved) return setLang(saved);
  if (!isTTY() || argv.some((a) => ["-h", "--help", "-V", "--version", "language"].includes(a))) return;
  const choice = await pick(t("language.firstRun"), "en");
  if (isCancel(choice)) return; // use EN this time, don't save: ask again next time
  setLang(choice);
  await save(choice);
}

// msc language [lang]: with an argument, set it directly (for scripts); without, ask, or just print the current language when there is no terminal.
export async function runLanguage(arg?: string): Promise<boolean> {
  let next: Lang;
  if (arg !== undefined) {
    if (!isLang(arg)) {
      console.error(t("language.invalid", { x: arg, list: Object.keys(LANGS).join(", ") }));
      return false;
    }
    next = arg;
  } else if (!isTTY()) {
    console.log(t("language.current", { name: LANGS[getLang()] }));
    return true;
  } else {
    const choice = await pick(t("language.choose"), getLang());
    if (isCancel(choice)) return true;
    next = choice;
  }
  setLang(next);
  await save(next);
  console.log(t("language.set", { name: LANGS[next] }));
  return true;
}

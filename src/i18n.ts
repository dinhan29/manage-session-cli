import en, { type Key } from "./locales/en.js";
import vi from "./locales/vi.js";

export type { Key };
export const LANGS = { en: "English", vi: "Tiếng Việt" } as const; // each language's name written in that language
export type Lang = keyof typeof LANGS;
export const isLang = (x: unknown): x is Lang => typeof x === "string" && Object.hasOwn(LANGS, x);

const dicts: Record<Lang, Record<Key, string>> = { en, vi };
let current: Lang = "en";
export const setLang = (l: Lang) => void (current = l);
export const getLang = () => current;

// Call t() at run time, not at module level (the language is not chosen yet at import time).
export function t(key: Key, params: Record<string, string | number> = {}): string {
  let s = dicts[current][key];
  if (s.includes("|")) [s] = s.split("|").slice(Number(params.n) === 1 ? 0 : 1);
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m));
}

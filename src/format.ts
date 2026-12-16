import { getLang, t } from "./i18n.js";

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31536000], ["month", 2592000], ["day", 86400], ["hour", 3600], ["minute", 60],
];

export function ago(d: Date, now = Date.now()): string {
  const sec = Math.round((d.getTime() - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat(getLang(), { numeric: "always" });
  for (const [unit, s] of UNITS) if (Math.abs(sec) >= s) return rtf.format(Math.trunc(sec / s), unit);
  return t("time.justNow");
}

export function size(bytes: number): string {
  // giống `claude --resume`: một chữ số thập phân, không có khoảng trắng (3.7KB, 1.3MB)
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)}MB`;
}

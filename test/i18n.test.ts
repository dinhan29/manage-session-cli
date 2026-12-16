import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { setLang, t } from "../src/i18n.js";
import { initLang, runLanguage } from "../src/language.js";

afterEach(() => {
  setLang("en");
  delete process.env.MSC_LANG;
});

describe("t", () => {
  it("số nhiều và tham số", () => {
    expect(t("count.sessions", { n: 1 })).toBe("1 session");
    expect(t("count.sessions", { n: 2 })).toBe("2 sessions");
    setLang("vi");
    expect(t("count.sessions", { n: 2 })).toBe("2 session");
  });
});

describe("initLang / runLanguage", () => {
  const dir = () => (process.env.MSC_CONFIG_DIR = mkdtempSync(join(tmpdir(), "msc-cfg-")));

  it("không có config, không có terminal: EN và không ghi file", async () => {
    const d = dir();
    await initLang([]);
    expect(t("list.noProjects")).toBe("No projects.");
    await expect(runLanguage()).resolves.toBe(true); // không có terminal: chỉ in ngôn ngữ hiện tại
    expect(() => readFileSync(join(d, "config.json"))).toThrow();
  });

  it("đọc config đã lưu; MSC_LANG thắng config", async () => {
    const d = dir();
    writeFileSync(join(d, "config.json"), JSON.stringify({ language: "vi" }));
    await initLang([]);
    expect(t("list.noProjects")).toBe("Không có project nào.");
    process.env.MSC_LANG = "en";
    await initLang([]);
    expect(t("list.noProjects")).toBe("No projects.");
  });

  it("runLanguage(vi) lưu config; mã sai thì từ chối", async () => {
    const d = dir();
    expect(await runLanguage("vi")).toBe(true);
    expect(JSON.parse(readFileSync(join(d, "config.json"), "utf8"))).toEqual({ language: "vi" });
    expect(await runLanguage("xx")).toBe(false);
  });
});

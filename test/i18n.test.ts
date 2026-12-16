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
  it("plurals and parameters", () => {
    expect(t("count.sessions", { n: 1 })).toBe("1 session");
    expect(t("count.sessions", { n: 2 })).toBe("2 sessions");
    setLang("vi");
    expect(t("count.sessions", { n: 2 })).toBe("2 session");
  });
});

describe("initLang / runLanguage", () => {
  const dir = () => (process.env.MSC_CONFIG_DIR = mkdtempSync(join(tmpdir(), "msc-cfg-")));

  it("no config, no terminal: EN and no file written", async () => {
    const d = dir();
    await initLang([]);
    expect(t("list.noProjects")).toBe("No projects.");
    await expect(runLanguage()).resolves.toBe(true); // no terminal: just print the current language
    expect(() => readFileSync(join(d, "config.json"))).toThrow();
  });

  it("reads saved config; MSC_LANG beats config", async () => {
    const d = dir();
    writeFileSync(join(d, "config.json"), JSON.stringify({ language: "vi" }));
    await initLang([]);
    expect(t("list.noProjects")).toBe("Không có project nào.");
    process.env.MSC_LANG = "en";
    await initLang([]);
    expect(t("list.noProjects")).toBe("No projects.");
  });

  it("runLanguage(vi) saves config; a bad code is rejected", async () => {
    const d = dir();
    expect(await runLanguage("vi")).toBe(true);
    expect(JSON.parse(readFileSync(join(d, "config.json"), "utf8"))).toEqual({ language: "vi" });
    expect(await runLanguage("xx")).toBe(false);
  });
});

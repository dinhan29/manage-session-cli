import { describe, expect, it } from "vitest";
import { assertInside } from "../src/fsutil.js";

describe("assertInside", () => {
  it("cho phép con của root", () => expect(() => assertInside("/r", "/r/a/b")).not.toThrow());
  it("chặn root, cha, ../, đường dẫn ngoài", () => {
    for (const p of ["/r", "/", "/r/../x", "/other/a", "/rx/a"]) expect(() => assertInside("/r", p)).toThrow();
  });
});

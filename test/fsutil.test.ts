import { describe, expect, it } from "vitest";
import { assertInside } from "../src/fsutil.js";

describe("assertInside", () => {
  it("allows children of root", () => expect(() => assertInside("/r", "/r/a/b")).not.toThrow());
  it("blocks root, parent, ../, outside paths", () => {
    for (const p of ["/r", "/", "/r/../x", "/other/a", "/rx/a"]) expect(() => assertInside("/r", p)).toThrow();
  });
});

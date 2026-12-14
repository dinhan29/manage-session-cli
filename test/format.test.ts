import { describe, expect, it } from "vitest";
import { size } from "../src/format.js";

describe("size", () => {
  it("định dạng giống claude --resume", () => {
    expect(size(500)).toBe("500B");
    expect(size(3.7 * 1024)).toBe("3.7KB");
    expect(size(667.5 * 1024)).toBe("667.5KB");
    expect(size(1.3 * 1024 ** 2)).toBe("1.3MB");
  });
});

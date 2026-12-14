import { describe, expect, it } from "vitest";
import { parseTranscript } from "../src/agents/claude.js";

const user = (content: string) => JSON.stringify({ type: "user", cwd: "/p", message: { content } });

describe("parseTranscript title", () => {
  it("không có prompt thường: chỉ dùng tên lệnh slash, bỏ tham số", () => {
    const raw = user("<command-name>/model</command-name>\n<command-args>opus</command-args>");
    expect(parseTranscript(raw).title).toBe("/model");
  });
  it("chỉ có lệnh không tham số", () => {
    const raw = user("<command-name>/clear</command-name>\n<command-args></command-args>");
    expect(parseTranscript(raw).title).toBe("/clear");
  });
  it("prompt thường thắng lệnh", () => {
    const raw = [user("<command-name>/clear</command-name>"), user("làm X")].join("\n");
    expect(parseTranscript(raw).title).toBe("làm X");
  });
});

import { describe, expect, it } from "vitest";
import { parseTranscript } from "../src/agents/claude.js";

const user = (content: string) => JSON.stringify({ type: "user", cwd: "/p", message: { content } });

describe("parseTranscript title", () => {
  it("no normal prompt: use only the slash command name, drop arguments", () => {
    const raw = user("<command-name>/model</command-name>\n<command-args>opus</command-args>");
    expect(parseTranscript(raw).title).toBe("/model");
  });
  it("command without arguments only", () => {
    const raw = user("<command-name>/clear</command-name>\n<command-args></command-args>");
    expect(parseTranscript(raw).title).toBe("/clear");
  });
  it("a normal prompt beats a command", () => {
    const raw = [user("<command-name>/clear</command-name>"), user("làm X")].join("\n");
    expect(parseTranscript(raw).title).toBe("làm X");
  });
});

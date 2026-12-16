import { PassThrough } from "node:stream";
import { describe, expect, it } from "vitest";
import { pickMany } from "../src/multipick.js";

const options = [
  { value: "ALL", label: "all" },
  { value: "a", label: "a" },
  { value: "b", label: "b" },
];
const run = async (keys: string[], opts = options) => {
  const input = new PassThrough() as unknown as NodeJS.ReadStream;
  const output = new PassThrough();
  const p = pickMany({ message: "x", options: opts, allValue: "ALL", filter: () => true, input, output } as never);
  for (const k of keys) {
    await new Promise((r) => setTimeout(r, 5));
    (input as unknown as PassThrough).write(k);
  }
  return p;
};
const TAB = "\t";
const DOWN = "\x1b[B";
const ENTER = "\r";

describe("pickMany: 'all' row sync", () => {
  it("selecting 'all' ticks everything", async () => {
    expect(new Set((await run([TAB, ENTER])) as string[])).toEqual(new Set(["ALL", "a", "b"]));
  });
  it("ticking every item ticks 'all' itself", async () => {
    expect(new Set((await run([DOWN, TAB, DOWN, TAB, ENTER])) as string[])).toEqual(new Set(["ALL", "a", "b"]));
  });
  it("unticking one item unticks 'all'", async () => {
    expect(new Set((await run([TAB, DOWN, TAB, ENTER])) as string[])).toEqual(new Set(["b"]));
  });
});

describe("pickMany: Enter with nothing ticked", () => {
  it("does nothing and stays on the screen; only returns after ticking then Enter", async () => {
    expect(await run([ENTER, ENTER, DOWN, TAB, ENTER])).toEqual(["a"]);
  });
});

describe("pickMany: locked items", () => {
  const locked = [options[0], options[1], { value: "b", label: "b", disabled: true }];
  it("'all' skips locked items", async () => {
    expect(new Set((await run([TAB, ENTER], locked)) as string[])).toEqual(new Set(["ALL", "a"]));
  });
});

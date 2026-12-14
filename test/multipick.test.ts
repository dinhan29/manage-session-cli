import { PassThrough } from "node:stream";
import { describe, expect, it } from "vitest";
import { pickMany } from "../src/multipick.js";

const options = [
  { value: "ALL", label: "all" },
  { value: "a", label: "a" },
  { value: "b", label: "b" },
];
const run = async (keys: string[]) => {
  const input = new PassThrough() as unknown as NodeJS.ReadStream;
  const output = new PassThrough();
  const p = pickMany({ message: "x", options, allValue: "ALL", filter: () => true, input, output } as never);
  for (const k of keys) {
    await new Promise((r) => setTimeout(r, 5));
    (input as unknown as PassThrough).write(k);
  }
  return p;
};
const TAB = "\t";
const DOWN = "\x1b[B";
const ENTER = "\r";

describe("pickMany: đồng bộ mục 'tất cả'", () => {
  it("chọn 'tất cả' thì tick hết", async () => {
    expect(new Set((await run([TAB, ENTER])) as string[])).toEqual(new Set(["ALL", "a", "b"]));
  });
  it("tick đủ từng mục thì 'tất cả' tự tick", async () => {
    expect(new Set((await run([DOWN, TAB, DOWN, TAB, ENTER])) as string[])).toEqual(new Set(["ALL", "a", "b"]));
  });
  it("bỏ một mục thì 'tất cả' mất tick", async () => {
    expect(new Set((await run([TAB, DOWN, TAB, ENTER])) as string[])).toEqual(new Set(["b"]));
  });
});

describe("pickMany: Enter khi chưa tick", () => {
  it("không chọn gì thì trả về mảng rỗng", async () => {
    expect(await run([DOWN, ENTER])).toEqual([]);
  });
});

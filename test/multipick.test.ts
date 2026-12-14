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
  it("không làm gì, vẫn ở màn hình đó; tick xong Enter mới trả kết quả", async () => {
    expect(await run([ENTER, ENTER, DOWN, TAB, ENTER])).toEqual(["a"]);
  });
});

describe("pickMany: mục bị khoá", () => {
  const locked = [options[0], options[1], { value: "b", label: "b", disabled: true }];
  it("'tất cả' bỏ qua mục bị khoá", async () => {
    expect(new Set((await run([TAB, ENTER], locked)) as string[])).toEqual(new Set(["ALL", "a"]));
  });
});

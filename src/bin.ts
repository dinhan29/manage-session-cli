#!/usr/bin/env node
// Entry point of the `msc` command. Checks the Node version BEFORE loading the
// app, so old Node prints a clear message instead of a syntax/import error.
const [major = 0, minor = 0] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 12)) {
  console.error(
    `msc needs Node.js 22.12 or newer (you have ${process.versions.node}). ` +
      `msc cần Node.js 22.12 trở lên (bạn đang dùng ${process.versions.node}).`,
  );
  process.exit(1);
}
await import("./index.js");

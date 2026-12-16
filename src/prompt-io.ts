import { PassThrough, type Readable } from "node:stream";

// Bug on Windows (ConPTY, e.g. the VS Code terminal): after each prompt clack turns raw mode off and pauses stdin,
// the next prompt turns it back on; keys are swallowed in between, so re-entering a list leaves nothing responding.
// Fix: turn raw mode on ONCE, keep stdin flowing, and have every prompt read from one shared stream.
// Every clack call must pass `...promptIo()`.

let shared: PassThrough | undefined;

const onData = (d: Buffer) => shared?.write(d);

export function promptIo(): { input?: Readable } {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return {}; // no terminal: let clack handle it
  if (!shared) {
    shared = new PassThrough();
    Object.assign(shared, { isTTY: true, setRawMode: () => shared }); // clack calls setRawMode: ignore it
    process.stdin.setRawMode(true);
    process.stdin.on("data", onData);
    process.stdin.resume();
    process.once("exit", releasePromptIo); // even on abnormal exit, put the terminal back to normal mode
  }
  return { input: shared };
}

// Call when the program ends: restore the terminal to normal mode and let the process exit.
export function releasePromptIo(): void {
  if (!shared) return;
  process.stdin.off("data", onData);
  process.stdin.setRawMode?.(false);
  process.stdin.pause();
  shared.destroy();
  shared = undefined;
}

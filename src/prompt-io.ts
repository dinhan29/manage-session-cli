import { PassThrough, type Readable } from "node:stream";

// Lỗi trên Windows (ConPTY, ví dụ terminal VS Code): sau mỗi prompt clack tắt raw mode và tạm dừng stdin,
// prompt kế tiếp bật lại; trong khoảng đó phím bị nuốt nên vào lại danh sách thì không bấm được gì.
// Cách chữa: bật raw mode MỘT lần, giữ stdin chạy liên tục, mọi prompt đọc từ một luồng dùng chung.
// Mọi lời gọi clack phải truyền `...promptIo()`.

let shared: PassThrough | undefined;

const onData = (d: Buffer) => shared?.write(d);

export function promptIo(): { input?: Readable } {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return {}; // không có terminal: để clack tự xử lý
  if (!shared) {
    shared = new PassThrough();
    Object.assign(shared, { isTTY: true, setRawMode: () => shared }); // clack gọi setRawMode: bỏ qua
    process.stdin.setRawMode(true);
    process.stdin.on("data", onData);
    process.stdin.resume();
    process.once("exit", releasePromptIo); // thoát bất thường vẫn trả terminal về chế độ thường
  }
  return { input: shared };
}

// Gọi khi kết thúc chương trình: trả terminal về chế độ thường và cho tiến trình thoát.
export function releasePromptIo(): void {
  if (!shared) return;
  process.stdin.off("data", onData);
  process.stdin.setRawMode?.(false);
  process.stdin.pause();
  shared.destroy();
  shared = undefined;
}

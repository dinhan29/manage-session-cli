# Kiến trúc và lộ trình

## Cấu trúc code (dự kiến)

```
src/
  index.ts        # khai báo lệnh (commander)
  ui.ts           # chọn / xác nhận, dùng chung mọi agent
  types.ts        # Project, Session, AgentAdapter
  trash-ui.ts     # msc trash tương tác: project -> backup -> khôi phục / xoá vĩnh viễn
  i18n.ts         # t(key, params), ngôn ngữ hiện tại
  language.ts     # chọn ngôn ngữ lần đầu, lệnh `msc language`, đọc/ghi ~/.msc/config.json
  locales/        # en.ts (bản gốc), vi.ts (phải đủ key, typecheck kiểm tra)
  trash.ts        # backup / restore / tự xoá khi hết hạn (dùng chung mọi agent)
  agents/
    index.ts      # đăng ký adapter
    claude.ts     # adapter Claude
test/             # chạy trên thư mục giả, không đụng ~/.claude thật
docs/
```

Thêm agent mới = thêm 1 file trong `agents/` + đăng ký. UI, lệnh và backup không đổi.

```ts
interface AgentAdapter {
  name: string;
  listProjects(): Promise<Project[]>;                   // msc projects
  listSessions(projectId: string): Promise<Session[]>;  // msc sessions
  planDelete(sessionId: string): Promise<DeletePlan>;   // session + các file/thư mục tồn tại của nó (cho dry-run, backup, xoá)
}
```

Adapter chỉ **liệt kê** file thuộc session. Việc di chuyển vào backup hay xoá do `trash.ts` làm.

## An toàn

1. Luôn hiện danh sách sẽ xoá và hỏi xác nhận (trừ `--yes`).
2. `--dry-run` chỉ in.
3. Chỉ tác động đường dẫn nằm dưới `<root>`; id phải khớp mẫu UUID (chặn `../`).
4. Không xoá session đang chạy.
5. Không test trên `~/.claude` thật; dùng thư mục tạm qua `CLAUDE_CONFIG_DIR`.

## Công nghệ (đã cài, ghim phiên bản)

| Việc | Thư viện |
|---|---|
| Runtime | Node >= 22.12 (ghi trong `engines` của `package.json`; user tự chuyển phiên bản) |
| Ngôn ngữ | TypeScript |
| Định nghĩa lệnh | `commander` |
| Chọn nhiều + tìm kiếm | `@clack/prompts` (`autocompleteMultiselect`) |
| Chạy khi phát triển | `tsx` |
| Test | `vitest` |

Lý do chọn: phổ biến nhất trong nhóm (theo lượt tải npm), và `@clack/prompts` là thư viện duy nhất đã tra có chọn nhiều kèm tìm kiếm sẵn.

**Input của prompt (`src/prompt-io.ts`)**: mọi lời gọi clack phải truyền `...promptIo()`. Trên Windows (ConPTY, nhất là terminal VS Code), clack tắt raw mode và tạm dừng stdin sau mỗi prompt, prompt sau bật lại; phím bị nuốt nên vào lại danh sách (Esc rồi vào lại) thì không bấm được gì. `promptIo()` bật raw mode một lần, giữ stdin chạy và đưa phím vào clack qua một luồng dùng chung; `index.ts` gọi `releasePromptIo()` khi kết thúc.

## Ngôn ngữ (i18n)

Không dùng thư viện. Mọi chữ hiển thị đi qua `t("key", { tham số })`; chuỗi nằm trong `src/locales/`. Thêm chữ mới = thêm key vào `en.ts` và `vi.ts` (thiếu key ở `vi.ts` là lỗi typecheck). Số nhiều viết `"một|nhiều"`, chọn theo tham số `n`. Không gọi `t()` ở mức module (lúc import chưa chọn ngôn ngữ); `index.ts` gọi `initLang()` trước khi dựng lệnh. Thêm ngôn ngữ = thêm file `locales/<mã>.ts` và một dòng trong `LANGS` (`i18n.ts`). Comment trong code viết bằng tiếng Anh; tài liệu `docs/vn/` là bản gốc tiếng Việt, `docs/eng/` là bản dịch.

## Tình trạng

| Phần | Trạng thái | Ghi chú |
|---|---|---|
| Khung project (TypeScript, commander, clack, vitest) | Xong | Node >= 22.12 |
| Đọc project và session của Claude | Xong | Tiêu đề lấy từ `/rename`, tiêu đề AI, prompt đầu hoặc tên lệnh slash đầu |
| Xoá session (`msc delete`) | Xong | Có `--dry-run`, `--yes`, `--permanent`; chọn vào backup hoặc xoá vĩnh viễn |
| Backup, `msc trash`, `msc restore` | Xong | Hỏi `[y/N]` dọn backup quá 30 ngày |
| Màn hình tương tác (`msc`) | Xong | Chọn nhiều bằng Tab, gõ để lọc, Esc để quay lại |
| Ngôn ngữ EN/VN, `msc language` | Xong | Mặc định EN, hỏi ở lần chạy đầu có terminal |
| Test tự động | Xong | Test trên thư mục giả |
| Dùng thử trên terminal thật (`npm link`) | **Chưa** | Người dùng tự làm, xem README |

## Mở rộng

### Thêm một agent mới (ví dụ Codex)
1. Viết `src/agents/<agent>.ts` theo interface `AgentAdapter` (`listProjects`, `listSessions`, `planDelete`, `root`).
2. Đăng ký trong `src/agents/index.ts`.
3. Viết `docs/vn/<agent>-storage.md và docs/eng/<agent>-storage.md` (session lưu ở đâu, xoá gì) giống `claude-storage.md`.
4. Thêm test trên thư mục giả như `test/claude.test.ts`.
5. Dùng bằng `msc --agent <tên>`.

Phần dùng chung, không cần sửa: UI, backup/restore, xoá, `trash`. Một điều chưa chắc: backup ghi `agent` và `root` trong manifest, nên mỗi agent cần `root` riêng; `msc restore` hiện chỉ tìm đúng agent đang chọn.

### Việc làm sau

| Việc | Ghi chú |
|---|---|
| Hiện session ẩn của `claude -p` / SDK | Chưa biết giá trị `entrypoint` của loại này |
| `Ctrl+A` xem mọi project | Giống picker của Claude |
| `--clean-history` | Lọc dòng trong `history.jsonl`, cần lưu vào backup để khôi phục |
| `--keep-days` | Đổi hạn backup (hiện cố định 30 ngày) |
| `--json` | In JSON cho script |
| `--resume` | Mở `claude --resume <id>` sau khi chọn |
| Phân biệt Esc và Ctrl+C | Phụ thuộc thư viện prompt |
| Cộng dung lượng thư mục phụ `<id>/` vào danh sách | Hiện chỉ tính file `.jsonl` |
| Đọc file `.jsonl` theo dòng | Hiện đọc cả file, chậm với file rất lớn |
| Đọc phiên bản từ `package.json` | Hiện ghi cứng `0.0.1` trong `src/index.ts` |
| Publish lên npm | **Việc cuối cùng.** Xem `publish.md` |

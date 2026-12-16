# manage-session-cli

CLI quản lý session của AI agent (hiện: Claude Code). Đọc `README.md` rồi `docs/` trước khi code:
- `docs/vn/commands.md`: lệnh và nguồn dữ liệu
- `docs/vn/claude-storage.md`: đường dẫn và quy tắc xoá của Claude
- `docs/vn/delete-and-backup.md`: hai cách xoá, backup
- `docs/vn/architecture.md`: cấu trúc, an toàn, lộ trình

Khi đổi hành vi, cập nhật tài liệu tương ứng trong `docs/vn/` (gốc) và `docs/eng/` (bản dịch) cùng lúc. `README.md` là tiếng Anh, `README.vi.md` là tiếng Việt.

## Quy ước

- TypeScript + Node >= 22.12. Thư viện: `commander`, `@clack/prompts`. Tra Context7 trước khi dùng API.
- Logic theo agent nằm trong `src/agents/<agent>.ts` qua `AgentAdapter`. `index.ts` và `ui.ts` không biết chi tiết agent.
- Tìm file theo session id, thiếu thì bỏ qua; parser `.jsonl` chịu lỗi (dòng hỏng thì bỏ qua).
- Đường dẫn project thật lấy từ `cwd` trong `.jsonl`, không suy từ tên thư mục.

## An toàn (bắt buộc)

- Mọi thao tác xoá có `--dry-run` và bước xác nhận.
- Chỉ xoá đường dẫn dưới thư mục gốc của agent (kiểm tra `path.resolve`); session id phải khớp UUID.
- Không chạy test trên `~/.claude` thật; dùng thư mục tạm qua `CLAUDE_CONFIG_DIR`.
- Không xoá session đang chạy.

## Lệnh

```
npm run dev -- <lệnh>   # chạy trực tiếp, ví dụ: npm run dev -- projects
npm run typecheck    # kiểm tra kiểu
npm test             # vitest
npm run build        # biên dịch ra dist/
```

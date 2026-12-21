# manage-session-cli (`msc`)

> [English](README.md) · **Tiếng Việt**

CLI xem và xoá session của AI coding agent. Hiện hỗ trợ **Claude Code**; thiết kế sẵn để thêm agent khác.

> Trạng thái: **v0.1.0**, bản công khai đầu tiên.

![msc sessions: chọn session cần xoá](docs/images/sessions.svg)

![msc: chọn cách xoá](docs/images/delete.svg)

_Dữ liệu minh hoạ. Session đang chạy bị khoá, không chọn được._

## Vì sao cần

`claude --resume` chỉ liệt kê session, không có phím xoá. Claude có `claude purge` nhưng nó xoá **cả project**, không xoá **từng session**.

## Yêu cầu

Node.js **22.12 trở lên** (kiểm tra bằng `node -v`).

## Cài đặt

```bash
npm install -g manage-session-cli
msc --help
```

Hoặc chạy một lần không cần cài: `npx manage-session-cli`.

> **Cảnh báo:** `msc` xoá file trong `~/.claude/`. Mặc định nó chuyển vào backup có thể khôi phục (giữ 30 ngày) và luôn hỏi xác nhận. Dùng `--dry-run` để xem trước. Xoá vĩnh viễn (`--permanent`) không hoàn tác được.

## Cài từ mã nguồn (để phát triển)

```bash
git clone <url-repo> && cd manage-session-cli
npm install
npm run build      # biên dịch ra dist/
npm link           # tạo lệnh msc toàn cục (gỡ: npm unlink -g manage-session-cli)
```

Không muốn cài toàn cục thì chạy trực tiếp từ mã nguồn: `npm run dev -- <lệnh>`, ví dụ `npm run dev -- projects`.

Các lệnh khác: `npm test` (chạy test), `npm run typecheck` (kiểm tra kiểu).

## Thử an toàn trước khi dùng dữ liệu thật

`msc` làm việc trên `~/.claude/` thật. Để thử trên dữ liệu giả, trỏ nó sang thư mục khác (chỉ có tác dụng trong terminal đó):

```bash
export CLAUDE_CONFIG_DIR=/tmp/msc-demo/claude   # nơi tìm session
export MSC_TRASH_DIR=/tmp/msc-demo/trash        # nơi để backup
```

Thư mục này phải tự tạo, với cấu trúc `projects/<tên>/<uuid>.jsonl`. Bỏ biến bằng `unset CLAUDE_CONFIG_DIR MSC_TRASH_DIR`.

## Cách dùng

```
msc projects            # 1. chọn project
msc sessions [project]  # 2. chọn các session muốn xoá (có ô chọn [ ])
                        # 3. chọn cách xoá: vào backup (khôi phục được) hoặc xoá vĩnh viễn
msc trash               # xem các session đã xoá vào backup
msc restore <id>        # khôi phục
msc language [en|vi]    # đổi ngôn ngữ hiển thị (mặc định en, hỏi ở lần chạy đầu)
```

Gõ `msc` không tham số = đi hết các bước trên bằng giao diện chọn.

`msc --help` xem danh sách lệnh, `msc --version` xem phiên bản.

## Tài liệu

| File | Nội dung |
|---|---|
| [docs/vn/commands.md](docs/vn/commands.md) | Các lệnh, màn hình, nguồn dữ liệu |
| [docs/vn/delete-and-backup.md](docs/vn/delete-and-backup.md) | Hai cách xoá và cách backup hoạt động |
| [docs/vn/claude-storage.md](docs/vn/claude-storage.md) | Claude lưu session ở đâu |
| [docs/vn/architecture.md](docs/vn/architecture.md) | Cấu trúc code, an toàn, tình trạng, việc mở rộng |
| [docs/vn/publish.md](docs/vn/publish.md) | Cách phát hành bản mới |

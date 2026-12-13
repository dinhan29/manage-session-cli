# manage-session-cli (`msc`)

CLI xem và xoá session của AI coding agent. Hiện hỗ trợ **Claude Code**; thiết kế sẵn để thêm agent khác.

> Trạng thái: **đang thiết kế, chưa có code.**

## Vì sao cần

`claude --resume` chỉ liệt kê session, không có phím xoá. Claude có `claude purge` nhưng nó xoá **cả project**, không xoá **từng session**.

## Yêu cầu

Node.js **22.12 trở lên** (kiểm tra bằng `node -v`).

## Cách dùng

```
msc projects            # 1. chọn project
msc sessions [project]  # 2. chọn các session muốn xoá (có ô chọn [ ])
                        # 3. chọn cách xoá: vào backup (khôi phục được) hoặc xoá vĩnh viễn
msc trash               # xem các session đã xoá vào backup
msc restore <id>        # khôi phục
```

Gõ `msc` không tham số = đi hết các bước trên bằng giao diện chọn.

`msc --help` xem danh sách lệnh, `msc --version` xem phiên bản.

## Tài liệu

| File | Nội dung |
|---|---|
| [docs/commands.md](docs/commands.md) | Các lệnh, màn hình, nguồn dữ liệu |
| [docs/delete-and-backup.md](docs/delete-and-backup.md) | Hai cách xoá và cách backup hoạt động |
| [docs/claude-storage.md](docs/claude-storage.md) | Claude lưu session ở đâu |
| [docs/architecture.md](docs/architecture.md) | Cấu trúc code, an toàn, các bước làm |

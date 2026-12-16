# Hai cách xoá và backup

## Khác nhau ở đâu

| | Chuyển vào backup (mặc định) | Xoá vĩnh viễn |
|---|---|---|
| Session có còn trong `claude --resume` | Không | Không |
| Khôi phục được | **Có**, bằng `msc restore` | **Không** |
| File còn trên ổ đĩa | Có, ở `~/.msc-trash/` tới khi hết hạn | Không |
| Giải phóng dung lượng ngay | Không | Có |
| Giống lệnh nào của Claude | Không có tương đương | `claude purge` ("This can't be undone") |
| Dùng khi | Dọn thường ngày, sợ xoá nhầm | Cần xoá hẳn (riêng tư, cần giải phóng ổ) |

Điểm khác với Claude: `claude purge` xoá thẳng cả **project** và không hoàn tác được. `msc` xoá từng **session** và mặc định vào backup.

Mặc định an toàn: chọn "Chuyển vào backup". "Xoá vĩnh viễn" phải chọn rõ ràng, và hỏi lại lần nữa `[y/N]`.

## Backup hoạt động thế nào

Thư mục backup là của `msc` (Claude không biết tới): `~/.msc-trash/`.

1. Khi xoá, `msc` **di chuyển** (không sao chép) các file của session sang `~/.msc-trash/<ngày-giờ>_<id>/`.
2. Mỗi file giữ nguyên đường dẫn tương đối so với `<root>`, ví dụ `projects/-Users-.../<id>.jsonl`.
3. Kèm `manifest.json`: id, tiêu đề, ngày xoá, ngày hết hạn, danh sách file.
4. Claude không thấy thư mục này nên session biến mất khỏi `claude --resume` ngay.

**Khôi phục:** `msc restore <id>` di chuyển ngược về đúng chỗ cũ. Nếu chỗ cũ đã có file trùng tên thì từ chối, không ghi đè.

**Backup hết hạn (30 ngày, cố định):** `msc` **không tự xoá**. Mỗi lần chạy bất kỳ lệnh nào, nếu có backup đã quá 30 ngày thì hiện thông báo và hỏi:

```
Có 2 session trong backup đã quá 30 ngày (3.1 MB). Xoá vĩnh viễn? (y/N)
```

- `N` hoặc Enter: không xoá gì, chạy lệnh bình thường (lần sau sẽ hỏi lại).
- `y`: xoá các backup quá hạn rồi chạy lệnh bình thường.
- Không có terminal (script, pipe) thì không hỏi.
- Thư mục trong `~/.msc-trash/` không có `manifest.json` hợp lệ bị bỏ qua, không bao giờ bị xoá.
- Hạn giữ lấy từ `expiresAt` trong manifest (chốt lúc xoá). Backup quá hạn mà chưa dọn vẫn khôi phục được.

## Lưu ý

- Backup vẫn là dữ liệu thật trên ổ đĩa tới khi hết hạn. Muốn xoá hẳn ngay: `--permanent` hoặc `msc trash --empty`.
- Việc lọc dòng trong `history.jsonl` chưa làm ở giai đoạn đầu, nên không nằm trong backup.

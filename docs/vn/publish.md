# Phát hành lên npm

Người dùng cài bằng `npm install -g manage-session-cli` (hoặc `npx manage-session-cli`). Bản đã publish không xoá hẳn được, và gói công khai thì ai cũng tải được.

## Đã sẵn sàng (kiểm tra 2026-12-17)

- `package.json`: `bin: msc` trỏ tới `dist/bin.js`, `license: MIT`, `author`, `keywords`, `engines: node >=22.12`, `files: [dist, README.vi.md]`.
- `LICENSE` (MIT).
- `src/bin.ts` kiểm tra phiên bản Node trước khi nạp app, Node cũ sẽ báo "cần Node >= 22.12" thay vì lỗi khó hiểu.
- `--version` đọc từ `package.json`.
- `prepublishOnly`: `typecheck`, `test`, `build`; lỗi thì không publish.
- Đã thử: `npm pack`, cài từ `.tgz` vào thư mục trống, chạy `msc --version`, `--help`, `projects` trên dữ liệu giả.
- Tên `manage-session-cli` còn trống trên npm lúc kiểm tra. **Kiểm tra lại trước khi publish:** `npm view manage-session-cli`.
- Tên `msc` đã có gói khác, ta chỉ dùng `msc` làm tên lệnh, không làm tên gói.

## Việc chỉ chủ dự án làm được

| Việc | Ghi chú |
|---|---|
| Tạo repo GitHub, push code | Sau đó thêm `repository`, `homepage`, `bugs` vào `package.json` và điền `<repo-url>` trong README |
| Tài khoản npmjs.com, bật 2FA, `npm login` | Cần để publish |
| Dùng thử vài ngày trên máy thật (`npm link`) | Sửa lỗi gặp phải trước khi công khai |

## Quy trình publish

1. `npm test` (Node 22.12+), `npm run build`.
2. `npm pack --dry-run`: xem danh sách file có đúng không.
3. `npm login`, rồi `npm publish` (`prepublishOnly` tự chạy typecheck, test, build).
4. Thử như người dùng thật, ở thư mục trống: `npx manage-session-cli --help`, hoặc `npm install -g manage-session-cli` rồi `msc`.
5. Tạo GitHub Release: `git tag v0.1.0 && git push --tags`, đính kèm file `.tgz` từ `npm pack`.

## Cập nhật bản sau

1. Sửa code, `npm test`.
2. `npm version patch` (hoặc `minor`/`major`): tự tăng số phiên bản và tạo tag git.
3. `npm publish`, rồi `git push --follow-tags`.

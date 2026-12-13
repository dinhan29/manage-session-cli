# Publish lên npm (việc cuối cùng, chưa làm)

Làm khi muốn người khác cài được bằng `npm install -g manage-session-cli`.
Khuyến nghị: dùng thử vài ngày trên máy mình (`npm link`) trước. Bản đã publish không xoá hẳn được, và gói công khai thì ai cũng tải được.

## Hiện trạng (kiểm tra ngày 2026-12-13)

- `package.json` đã có `bin: msc`, `files: ["dist"]`, `engines: node >=22.12`.
- `dist/index.js` có dòng `#!/usr/bin/env node`.
- `npm pack --dry-run` ra gói 12 file, 9.2 kB, chỉ gồm `dist/`, `README.md`, `package.json`.
- Tên `manage-session-cli` chưa ai dùng trên npm lúc kiểm tra. **Kiểm tra lại trước khi publish:** `npm view manage-session-cli`.
- Tên `msc` đã có gói khác, nhưng ta chỉ dùng `msc` làm tên lệnh, không làm tên gói.

## Cần làm trước khi publish

| Việc | Ghi chú |
|---|---|
| Thêm file `LICENSE` | Chưa chọn giấy phép (thường MIT). Cần tên tác giả |
| Thêm `license`, `author`, `repository`, `keywords`, `homepage` vào `package.json` | Hiện trên trang npm |
| Thêm script `prepublishOnly`: `npm run build && npm test` | Tránh publish nhầm bản chưa build hoặc test lỗi |
| README: thêm mục cài từ npm (`npm install -g manage-session-cli`) | Hiện README chỉ hướng dẫn clone |
| README: ghi rõ cảnh báo cho người lạ | Tool xoá file trong `~/.claude/`; có backup, `--dry-run`, hỏi xác nhận |
| Báo lỗi dễ hiểu khi Node quá cũ | Node 18 hiện báo lỗi khó hiểu thay vì "cần Node >= 22.12" |
| Đọc phiên bản từ `package.json` | `--version` đang ghi cứng `0.0.1` trong `src/index.ts` |
| Điền `<url-repo>` trong README | Cần repo GitHub đã tạo |
| Dùng thử trên máy thật vài ngày (`npm link`) | Sửa lỗi gặp phải trước khi công khai |
| Xem lại các việc "làm sau" nào nên có trước bản đầu | Đặc biệt: phát hiện session đang chạy chính xác hơn (liên quan an toàn khi xoá) |

## Quy trình publish

1. `nvm use 22`, `npm test`, `npm run build`.
2. `npm pack --dry-run`: xem danh sách file có đúng không.
3. Đăng ký tài khoản npmjs.com, bật xác thực hai lớp, `npm login`.
4. `npm publish`.
5. Thử như người dùng thật, ở thư mục trống: `npx manage-session-cli --help`, hoặc `npm install -g manage-session-cli` rồi `msc`.

## Cập nhật bản sau

1. Sửa code, `npm test`.
2. `npm version patch` (hoặc `minor`/`major`): tự tăng số phiên bản trong `package.json` và đánh dấu mốc phiên bản trong lịch sử commit.
3. `npm publish`.

## Chưa kiểm tra

- Chưa cài thử từ file `.tgz` hoặc từ npm trên máy sạch.
- Chưa chạy `npm publish` bao giờ (cần tài khoản).

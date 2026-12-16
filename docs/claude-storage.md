# Claude lưu session ở đâu

Nguồn: docs Claude Code (trang `sessions` và `claude-directory`) và kiểm tra trên máy dev (bản 2.1.337).
`<root>` = `$CLAUDE_CONFIG_DIR` nếu có, không thì `~/.claude/`.

## Các thứ thuộc về 1 session (`<id>`)

`msc` xoá / backup các mục dưới đây, **mục nào không tồn tại thì bỏ qua**.

| Đường dẫn | Nội dung | Ghi chú |
|---|---|---|
| `projects/<project>/<id>.jsonl` | Toàn bộ hội thoại | **Bắt buộc.** Đây là thứ `--resume` liệt kê |
| `projects/<project>/<id>/` | Thư mục phụ: `subagents/`, `tool-results/`, `mcp-tasks/` | Theo docs |
| `projects/<project>/<id>.orphaned-*`, `<id>.jsonl.superseded-*` | Bản transcript cũ | Theo docs |
| `file-history/<id>/` | Snapshot để undo sửa file | |
| `session-env/<id>/` | Biến môi trường | |
| `debug/<id>.txt` | Log debug | |
| `image-cache/<id>/`, `uploads/<id>/`, `dev-mods/<id>/` | Cache ảnh, file upload | Theo docs |

Định dạng do Claude quy định và đổi theo phiên bản, nên khi Claude cập nhật cần kiểm tra lại bảng này.

## Không đụng

`projects/<project>/memory/` (dùng chung cả project), `history.jsonl`, `~/.claude.json`, `settings.json`, `.credentials.json`, `plugins/`, `shell-snapshots/`, `backups/`.

## Cách Claude tự dọn (tham khảo)

- Tự xoá file quá `cleanupPeriodDays` (mặc định 30 ngày).
- `claude purge [path]` xoá dữ liệu của **cả một project**, có `--dry-run`, `--yes`; không có lệnh xoá từng session.

## Về file `.jsonl`

Mỗi dòng là một JSON có trường `type`. `cwd`, `gitBranch`, `timestamp` nằm ở dòng `user`/`system`/`attachment`, **không** ở các dòng đầu. Tiêu đề AI nằm ở dòng `ai-title` (trường `aiTitle`). Dòng hỏng thì bỏ qua.

Session đang chạy: Claude ghi registry `<root>/sessions/<pid>.json` cho mỗi tiến trình (`pid`, `sessionId`, `status` busy/waiting/idle, `kind`, `cwd`...). Session đang chạy = có file với `sessionId` đó và `pid` còn sống (`process.kill(pid, 0)`). Docs chính thức chỉ nói đọc trạng thái bằng `claude agents --json` (có `pid`, `status`, `sessionId`); file registry này **không có trong docs**, đọc từ máy thật (Claude 2.1.348) nên có thể đổi. Không có thư mục `sessions/` (bản cũ) thì dùng mtime < 5 phút. Chưa xử lý: session nền (`claude --bg`, trạng thái ở `jobs/<id>/state.json`); pid bị tái dùng sau khi crash chỉ gây khoá thừa.

## Đã kiểm tra khi code (bước 2)

- **Tiêu đề từ prompt:** các dòng `user` đầu thường là nhiễu (`isMeta: true`, hoặc nội dung bắt đầu bằng `<command-name>`, `<local-command-caveat>`). Phải bỏ chúng. Session chỉ chứa lệnh slash (`/clear`, `/login`...) không có prompt thật → lấy **tên lệnh** từ thẻ `<command-name>`, bỏ `<command-args>` (đối chiếu với `claude --resume`: session `/clear` kèm tham số vẫn hiện `/clear`). Không có cả lệnh → "(không có tiêu đề)". Nội dung `message.content` có thể là chuỗi hoặc mảng block.
- **`ai-title`:** nhiều session không có; nếu có nhiều dòng thì lấy dòng cuối.
- **Tên `/rename`:** dòng `{"type":"custom-title","customTitle":"..."}` (kèm `agent-name`), có thể lặp nhiều lần → lấy dòng cuối. Ưu tiên cao hơn `ai-title`. Ngoài ra còn file `<id>/custom-title.json` trong thư mục phụ của session (bị xoá cùng thư mục `<id>/`).
- **Phát hiện `claude -p`/SDK:** mỗi dòng `user` có trường `entrypoint` (thấy giá trị `cli`). ❓ Giá trị của session `-p` chưa biết nên chưa lọc. Hiện chỉ lọc session có prompt đầu là `/loop`.

# Các lệnh

Gốc dữ liệu Claude (`<root>`): `$CLAUDE_CONFIG_DIR` nếu có, không thì `~/.claude/`.

## 1. `msc projects`: danh sách project

| Hiển thị | Lấy từ |
|---|---|
| Project | Các thư mục con của `<root>/projects/` |
| Đường dẫn thật | Trường `cwd` trong một file `.jsonl` của project (không suy từ tên thư mục vì tên đã mất thông tin) |
| Số session | Số file `<id>.jsonl` trong thư mục project |
| Dung lượng | Tổng kích thước các file đó |

Chọn một project → sang lệnh 2.

**Quay lại:** trong luồng `msc` / `msc projects`, `Esc` ở danh sách session về danh sách project; `Esc` ở danh sách project thì thoát. Xoá xong (hoặc chọn "Huỷ" ở bước chọn cách xoá) thì quay lại danh sách session đã làm mới. Với `msc sessions [project]` đi thẳng vào danh sách session nên `Esc` là thoát. Thư viện không phân biệt `Esc` và `Ctrl+C`, nên `Ctrl+C` cũng chỉ lùi một bước.

Khi chạy trong terminal, `msc`, `msc projects` và `msc sessions` đều là màn hình chọn tương tác. Khi không có terminal (pipe, script) thì chỉ in danh sách ra màn hình.

## 2. `msc sessions [project]`: danh sách session

Giống `claude --resume` (bản in thuần khi không có terminal), thêm ô chọn `[ ]` ở đầu mỗi dòng. `[project]` bỏ trống = thư mục đang đứng.

```
 Sessions - /Users/dinhan/Projects/learn-vocabulary
 > [x] Context7 MCP plugin              2 hours ago   main    1.2MB
   [ ] Thêm tính năng học từ vựng       3 days ago    main    340.1KB
 gõ chữ để tìm - tab chọn - enter xoá - esc quay lại
```

| Hiển thị | Lấy từ |
|---|---|
| Danh sách | `<root>/projects/<project>/<id>.jsonl` |
| Tiêu đề | Thử lần lượt: tên đặt bằng `/rename` (dòng `custom-title`) → dòng `ai-title` → prompt `user` đầu tiên → **tên lệnh slash đầu tiên** (`/clear`, `/login`; bỏ tham số) → "(không có tiêu đề)" |
| Thời gian | mtime của `.jsonl` ("2 hours ago") |
| Nhánh git | Trường `gitBranch` |
| Dung lượng | Kích thước `.jsonl`, định dạng như `claude --resume`: một chữ số thập phân, không có khoảng trắng (`3.7KB`, `1.3MB`) |

**Hiển thị đúng như `claude --resume`:** không hiện session do `claude -p` / Agent SDK tạo, hay session có prompt đầu là `/loop`. Session đang chạy bị đánh dấu và không cho chọn.

**Bố cục:** mỗi session hai dòng như `claude --resume`: dòng trên là tiêu đề, dòng dưới là `thời gian · branch · dung lượng` (thêm `đang chạy` nếu có). Ô tìm chỉ lọc theo tiêu đề và branch, không lọc theo dòng thông tin. Thời gian lấy từ `mtime` của file; chưa xác nhận `claude --resume` dùng `mtime` hay timestamp của dòng cuối (hai giá trị lệch nhau chừng chục giây).

| Phím | Việc |
|---|---|
| `↑` `↓` / `k` `j` | Di chuyển |
| `Tab` | Chọn / bỏ chọn (Space là ký tự tìm kiếm, không phải phím chọn) |
| Gõ chữ | Lọc theo tiêu đề (không cần bấm `/`) |
| `Enter` | Sang bước xoá (lệnh 3). Chưa chọn gì thì không làm gì |
| `Esc` | Quay lại một bước (xem bên dưới) |

**Chọn nhiều (dùng chung với `msc trash`, `src/multipick.ts`):** dòng "Tất cả" ở đầu đồng bộ hai chiều với các ô bên dưới (tick đủ thì tự tick, bỏ một ô thì tự bỏ; session đang chạy bị khoá nên không tính). Dòng `Đã chọn x/y` chỉ hiện khi đã tick. Enter khi chưa tick gì thì không làm gì và không báo gì.

## 3. `msc delete <id...>`: xoá

Chọn xong ở lệnh 2 thì tự vào bước này. Hiện danh sách session, rồi hỏi cách xoá:

```
Xoá 2 session:
  - Context7 MCP plugin   (1.2MB)
  - /clear                (12.0KB)

Chọn cách xoá:
 > Chuyển vào backup      khôi phục được trong 30 ngày   (mặc định)
   Xoá vĩnh viễn          KHÔNG khôi phục được
   Huỷ
```

Chi tiết hai cách và điểm khác nhau: [delete-and-backup.md](delete-and-backup.md).

| Cờ | Ý nghĩa |
|---|---|
| `--dry-run` | Chỉ in các đường dẫn sẽ bị tác động |
| `--permanent` | Xoá vĩnh viễn (bỏ qua backup) |
| `--yes` | Bỏ qua hỏi xác nhận (dùng cho script) |

## 4. `msc trash` và `msc restore <id>`

| Lệnh | Việc |
|---|---|
| `msc trash` | Có terminal: chọn project (gom theo `projectPath` trong manifest) → danh sách backup kiểu `msc sessions` (Tab chọn; mục "Tất cả" ở đầu đồng bộ hai chiều với các ô bên dưới; có dòng `Đã chọn x/y`; Enter khi chưa tick gì thì không làm gì và không báo gì, màn hình giữ nguyên) → menu hành động, mặc định **Khôi phục**, kế đó "Xoá vĩnh viễn" (đỏ, hỏi lại `[y/N]`). Khôi phục nhiều session: session nào lỗi (trùng file) thì báo riêng, các session còn lại vẫn khôi phục. Esc lùi một bước. Không có terminal: in danh sách phẳng, kèm ngày xoá và ngày hết hạn |
| `msc trash --empty` | Xoá vĩnh viễn toàn bộ backup ngay |
| `msc restore <id>` | Đưa session về chỗ cũ; `claude --resume` thấy lại. Từ chối nếu chỗ cũ đã có file trùng |

Mỗi lần chạy lệnh, nếu có backup quá 30 ngày thì hỏi `[y/N]` có xoá không (xem `delete-and-backup.md`).

## 5. `msc language [lang]`: ngôn ngữ hiển thị

Hỗ trợ `en` (mặc định) và `vi`. Mọi chữ do `msc` in ra (mô tả lệnh, prompt, thông báo, "2 hours ago"/"2 giờ trước") theo ngôn ngữ này. Không dịch: tiêu đề session, đường dẫn, lỗi gốc của hệ điều hành.

| Lệnh | Việc |
|---|---|
| `msc language vi` | Đặt luôn và lưu (dùng được trong script). Mã sai thì báo lỗi, exit code 1 |
| `msc language` | Có terminal: hiện menu chọn. Không có terminal: in ngôn ngữ hiện tại |

**Cách chọn ngôn ngữ, theo thứ tự:** biến `MSC_LANG` → `language` trong `~/.msc/config.json` → hỏi một lần (xem dưới) → `en`.

**Lần chạy đầu** = lần đầu chạy `msc` có terminal mà chưa có config (không phải lúc `npm install`). Hiện menu `English / Tiếng Việt`, lưu lựa chọn. Esc = dùng `en` lần này, không lưu, lần sau hỏi lại. Không hỏi khi: không có terminal (script không được treo), `--help`, `--version`, `msc language`.

`MSC_LANG` thắng config: nếu đã đặt biến này thì `msc language` vẫn lưu nhưng chưa có tác dụng. `MSC_CONFIG_DIR` đổi thư mục config (dùng cho test).

**Chưa dịch:** thông báo lỗi cú pháp và nhãn `(default: ...)` do commander tự sinh. Xác nhận xoá vẫn là `[y/N]` ở cả hai ngôn ngữ.

## `msc --help` và `msc --version`

| Lệnh | Việc |
|---|---|
| `msc --help` (`-h`) | Liệt kê các lệnh và cờ chung |
| `msc <lệnh> --help` | Cờ của riêng lệnh đó, ví dụ `msc delete --help` |
| `msc --version` (`-V`) | In phiên bản của CLI này |

Hai lệnh này do `commander` tự sinh, không cần viết thêm code xử lý.

## Cờ dùng chung

`--agent <tên>` chọn agent, mặc định `claude`.

## Để sau

Xem danh sách đầy đủ ở mục "Mở rộng" trong `architecture.md`.

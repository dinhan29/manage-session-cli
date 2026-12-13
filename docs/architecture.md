# Kiến trúc và lộ trình

## Cấu trúc code (dự kiến)

```
src/
  index.ts        # khai báo lệnh (commander)
  ui.ts           # chọn / xác nhận, dùng chung mọi agent
  types.ts        # Project, Session, AgentAdapter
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

## Các bước

- [x] 1. Khởi tạo project (`package.json` có `bin`, `tsconfig`, khung lệnh trong `src/index.ts`)
- [x] 2. Kiểm tra `.jsonl` thật (kết quả ở `claude-storage.md`)
- [x] 3. Adapter Claude + `msc projects`, `msc sessions` (chỉ in)
- [x] 4. `msc delete --dry-run`
- [x] 5. Backup (`trash.ts`), xoá vĩnh viễn, hỏi chọn cách xoá
- [x] 6. `msc trash`, `msc restore`, hỏi dọn backup quá hạn
- [ ] 7. Chế độ tương tác `msc` (project → session → xoá)
- [ ] 8. Test trên thư mục giả; `npm link` dùng thử

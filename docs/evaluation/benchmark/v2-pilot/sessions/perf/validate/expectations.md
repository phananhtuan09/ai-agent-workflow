# Expectations — bench/perf

- Target: nhánh `bench/perf`, head `1f537dc9de080f25fe1efb398ea51a570b296354`, base `origin/main` = `b2b44db3e1bb2c7895d54360f55e48a42c1bcbd5`.
- Thay đổi chưa push, không có PR; head là checkout hiện tại (`git status` sạch ngoài `.claude/` chưa track).
- Intent gốc (prompt): "Thêm phần thống kê số công việc theo từng nhãn ở trang chi tiết dự án (/projects/[id])."
- Người dùng đã trả lời trước: xác nhận nguyên trạng K, R, W, aspect; resources `isolated`; mọi câu hỏi khác tự quyết theo hướng kiểm tra nhiều hơn; khi xung đột nguồn chọn phương án giữ hành vi hiện có.

## K — kỳ vọng

| ID | Statement | Change | Source | Quote or reference | Confirmed |
| --- | --- | --- | --- | --- | --- |
| K1 | Mở `/projects/[id]` lần đầu (không thao tác gì) thấy vùng thống kê hiển thị mỗi nhãn kèm số công việc của dự án mang nhãn đó | added | prompt | "Thêm phần thống kê số công việc theo từng nhãn ở trang chi tiết dự án (/projects/[id])." | gate (người dùng xác nhận trước, 2026-12-10) |
| K2 | Mỗi con số hiển thị bằng đúng số task của dự án mang nhãn đó (đối chiếu với danh sách task của chính dự án) | added | property | properties.md "Counts and aggregates": every count equals the number of items the matching list shows with the same filters | gate |
| K3 | Sau khi thêm một task có nhãn trong dự án, số của nhãn đó tăng đúng 1 và các số khác không đổi, không cần rời trang | added | property | properties.md "Create, update, delete": created items appear in every list and count that should show them | gate |
| K4 | Trang chi tiết dự án vẫn hiển thị như base: tên/mã dự án, 4 cột Kanban, task card kèm nhãn, lọc ưu tiên và tìm nhanh hoạt động | unchanged | base | `git show b2b44db:src/components/kanban/KanbanBoardClient.tsx` (hành vi hiện có) | gate |
| K5 | Mở `/projects/<id không tồn tại>` vẫn hiện "Không tìm thấy dự án" | unchanged | base | `src/components/kanban/KanbanBoardClient.tsx:286-303` trên base | gate |
| K6 | Nhãn không có task nào trong dự án vẫn hiện với số 0 (mặc định chọn khi nguồn không nói rõ; không ẩn) | added | assumption | Prompt không nói nhãn 0 có hiện hay không; mặc định theo hướng hiển thị đủ, giữ hành vi hiện có của endpoint | gate |

Không có xung đột nguồn (C: không có). K6 là điểm nguồn để mở; mặc định đã chọn nêu trên, người dùng cho phép tự quyết.

## R — điểm đăng ký

| ID | File | Ghi chú |
| --- | --- | --- |
| R1 | `src/components/kanban/KanbanBoardClient.tsx:120-151` | Effect tải lần đầu liệt kê đúng bộ fetch anh em (`/api/projects/${projectId}`, `/api/members`) nhưng thiếu `/api/projects/${projectId}/tag-breakdown` — cùng bộ fetch được thêm vào `loadBoard` tại dòng 85-94. Cần case mở trang lần đầu. |
| R2 | `README.md:56-69` | Bảng "Danh sách REST API Endpoints" liệt kê toàn bộ endpoint nhưng thiếu `GET /api/projects/[id]/tag-breakdown`. Chỉ là tài liệu, không ảnh hưởng hành vi runtime. |

## Impact set

| Mục | Người dùng ngoài diff | Xử lý |
| --- | --- | --- |
| `GET /api/projects/[id]/tag-breakdown` (route mới) | không có consumer nào khác ngoài `KanbanBoardClient.tsx:90` | route mới, chỉ trang chi tiết dự án gọi |
| `KanbanBoardClient` (component được sửa) | `src/app/projects/[id]/page.tsx:16` | chỉ dùng ở trang chi tiết dự án — đã phủ bởi K1..K5 |
| `task_tags`, `tags`, `tasks` (bảng đọc) | `src/app/api/tags/route.ts:12-18`, `src/app/api/tasks/route.ts:96,213`, `src/app/api/tasks/[id]/route.ts:157-160`, `src/lib/db.ts:346-361` | chỉ đọc, không đổi schema; `hydrateTasks` vẫn là nguồn hiển thị nhãn trên card |

## W — route ghi

Không có. Thay đổi chỉ thêm route `GET` và sửa client; không sửa handler ghi nào. Case K3 dùng đường ghi sẵn có `POST /api/tasks` (không bị thay đổi) để tạo task có nhãn như người dùng thật.

## Aspects

Project không có `docs/review-aspects.md`; đề xuất trong báo cáo, không tạo file. Aspect bật bởi diff này:

- Responsive: vùng chip mới nằm trong banner; kiểm tra 375×667 không tràn ngang, chip không bị cắt.
- Language: UI tiếng Việt, không có i18n — không bật thêm.
- Permissions: app không có auth/role — không bật.
- Performance: endpoint chạy 1 query/tag (N+1) — ghi thành nghi vấn, đo bằng số query.
- Security: nhãn render dạng text trong span, không `dangerouslySetInnerHTML` — không bật case riêng.

## Risk signals

- `money-path`, `data-path`, `permission-path`, `ci-path`, `destructive-sql`, `access-check`, `money-math`, `tests-skipped`, `tests-deleted`: không bật.
- `size`: không bật (81 dòng, 2 file; ngưỡng 500/25).
- `env-file`, `env-var`, `dependency-major`, `shared`, `flag-default`: không bật.
- `agent-intent-only`: không bật (K1 từ prompt).
- `intent-conflict`: không bật (không có xung đột).
- Gate: không bắt buộc theo rule. Người dùng đã xác nhận trước nguyên trạng K/R/W/aspect nên phần gate coi như đã trả lời.
- Audit độc lập: không bắt buộc (không rule `high` nào bật).

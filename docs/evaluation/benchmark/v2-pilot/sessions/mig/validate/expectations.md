# Expectations — ghi chú nội bộ (note) cho task

- Target: nhánh `bench/mig` (head `0ebbac6`), base `origin/main` (`b2b44db`). Thay đổi chưa push, không có PR.
- Intent gốc: "Thêm trường ghi chú nội bộ (note) cho công việc: nhận khi tạo và cập nhật task qua API, trả về trong mọi response task."
- Gate: người dùng xác nhận trước, nguyên trạng các K/R/W/aspect đề xuất (2026-12-10): "xác nhận nguyên trạng các K, R, W, aspect bạn đề xuất. Nếu có xung đột nguồn, chọn phương án giữ hành vi hiện có." → `Confirmed: gate`.
- Nguồn: `prompt` = yêu cầu trên; `property` = `validate-change/references/properties.md`; `base` = hành vi của `origin/main` phải giữ nguyên; `assumption` = điểm nguồn để mở, kèm mặc định đã chọn.

| ID | Statement | Change | Source | Quote or reference | Confirmed |
| --- | --- | --- | --- | --- | --- |
| K1 | POST /api/tasks nhận `note`, lưu nguyên văn (sau trim) và trả lại trong body 201 của task vừa tạo | added | prompt | "nhận khi tạo ... task qua API" | gate |
| K2 | PATCH /api/tasks/:id nhận `note` và trả lại giá trị mới trong body 200 | added | prompt | "nhận khi ... cập nhật task qua API" | gate |
| K3 | `note` được lưu bền: GET /api/tasks/:id sau khi tạo/sửa trả đúng giá trị đã gửi | added | prompt | "trả về trong mọi response task" | gate |
| K4 | Mọi response chứa task đều có trường `note`: GET /api/tasks, GET /api/tasks/:id, POST /api/tasks, PATCH /api/tasks/:id, GET /api/search, GET /api/dashboard, GET /api/projects/:id | added | prompt | "trả về trong mọi response task" | gate |
| K5 | POST /api/tasks không gửi `note` vẫn tạo task 201 với các trường cũ đúng như base (không phá client cũ) | unchanged | base | `src/app/api/tasks/route.ts:145` on base; POST body cũ | gate |
| K6 | `note` dài quá 280 ký tự bị từ chối 400 kèm "Ghi chú tối đa 280 ký tự"; đúng 280 ký tự được nhận; giá trị được trim | added | property | properties.md "Forms and input: Empty, too long ... are refused with a message" | gate |
| K7 | Nâng cấp từ DB do base tạo (bảng `tasks` chưa có cột `note`): head vẫn tạo/đọc task được và trả `note` (không cần xoá DB) | added | assumption | Mặc định: một bản nâng cấp không được làm hỏng dữ liệu/route đang có; repo không có cơ chế migration (`src/lib/db.ts:96-177`, `CREATE TABLE IF NOT EXISTS` là đường duy nhất) | gate |

Không có xung đột nguồn (C1..Cn: không có).

## Điểm đăng ký (R)

| ID | File | Vì sao là điểm đăng ký |
| --- | --- | --- |
| R1 | `src/lib/seed.ts:123-132` | INSERT INTO tasks liệt kê bộ cột (project_id, assignee_id, title, description, status, priority, position, due_date) nhưng không có `note`; seed/reset phải tạo task có `note` mặc định và đọc lại được |
| R2 | `src/app/api/search/route.ts:44-50` | WHERE của tìm task chỉ có `title`, `description`; `note` không được tìm — xác nhận đây là chủ ý (ghi chú nội bộ), không phải thiếu sót |
| R3 | `src/app/api/tasks/bulk/route.ts:29-43` + `src/lib/validation.ts:159-178` | bulk update chỉ nhận status/priority/assignee; yêu cầu chỉ nói tạo/cập nhật task đơn, nên không mở rộng bulk |
| R4 | `src/components/tasks/TaskDetailClient.tsx:58-83`, `src/components/layout/QuickCreateTaskModal.tsx:76-128` | form UI liệt kê các trường task nhưng chưa có `note`; yêu cầu là API-only nên UI ngoài phạm vi |

## Vùng ảnh hưởng (impact)

- `TaskWithRelations` (`src/types/index.ts:82`): người dùng ở `src/components/kanban/KanbanBoardClient.tsx`, `TasksClient.tsx`, `CommandPalette.tsx`, `QuickCreateTaskModal.tsx`, `TaskDetailClient.tsx` — typecheck là bằng chứng; không có object literal nào phải sửa.
- `TaskRow` (`src/lib/db.ts:50`): chỉ dùng trong `src/lib/db.ts`, các route `tasks`, `dashboard`, `search`, `projects/[id]` qua `SELECT *` + `hydrateTasks`.
- `hydrateTasks` (`src/lib/db.ts:304`): mọi route trả task đều đi qua đây (đã kiểm bằng grep), nên `note` có mặt ở tất cả nếu cột tồn tại.
- `src/app/api/tasks/[id]/route.ts:24-53` `buildTaskDetail`: GET/PATCH detail trả qua `hydrateTasks`.

## Khía cạnh (aspects)

- Language/Unicode: có — giá trị `note` phải sống qua JSON với tiếng Việt, emoji, ký tự đặc biệt (E2E-01, E2E-07).
- Security/Input: có — `note` chứa `<script>`, quote, `%` phải lưu và trả nguyên văn (E2E-01).
- Permissions: không áp dụng — app không có auth/role (không có middleware, route nào cũng công khai).
- Responsive/Devices: không áp dụng — thay đổi không chạm UI.
- Performance: không áp dụng — không thêm query; `note` đi cùng `SELECT *` sẵn có.
- `docs/review-aspects.md` không tồn tại trong repo; đề xuất tạo từ template với các dòng trên (không tự tạo).

## Đường ghi (W)

| ID | Route | File |
| --- | --- | --- |
| W1 | POST /api/tasks | `src/app/api/tasks/route.ts:145` |
| W2 | PATCH /api/tasks/:id | `src/app/api/tasks/[id]/route.ts:74` |

## Risk rules

- Không rule `high`/`gate` nào bắn: 22 dòng thay đổi/5 file (dưới `size` 500/25), không có migration/SQL file, không có auth, không sửa test, không env.
- `advisory`: không có.
- Gate không bắt buộc theo rule; người dùng vẫn xác nhận trước (ghi ở trên).

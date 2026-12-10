# Review handoff — 1f537dc9de080f25fe1efb398ea51a570b296354

- Trạng thái: Chưa thể merge — cần sửa
- Phát hiện: PR-01 (Cần sửa, K1), PR-02 (Cần quyết định, K2)
- So sánh: `origin/main` (`b2b44db3e1bb2c7895d54360f55e48a42c1bcbd5`) → head `1f537dc9de080f25fe1efb398ea51a570b296354`, diff 2 file +81/−1.
- Không có PR description (thay đổi chưa push, không có PR) → không có mục đối chiếu PR description; đây là giới hạn, không phải lỗi.

## Phát hiện

- PR-01 — `Cần sửa`: `src/components/kanban/KanbanBoardClient.tsx:120-151`. Effect tải lần đầu chỉ `Promise.all` hai request `/api/projects/${projectId}` và `/api/members`; request `/api/projects/${projectId}/tag-breakdown` chỉ có trong `loadBoard` (`:85-94`). Người dùng mở `/projects/[id]` lần đầu (điều kiện: chưa có sự kiện `pulseboard:data-changed`) → `tagBreakdown` vẫn là `[]` → khối chip ở `:374-388` render rỗng, không có thống kê nào. Bằng chứng runtime: E2E-01 FAIL trên head (6 chip mong đợi, nhận 0), xem `.runtime-e2e/perf/light/head-final/`; đối chiếu E2E-02 PASS sau khi tạo task (khi `loadBoard` chạy). Cần sửa: thêm request tag-breakdown vào effect tải lần đầu (hoặc gọi chung một hàm tải cho cả hai đường).

## Cần quyết định

- PR-02: Số theo nhãn là tổng toàn dự án, không phản ánh bộ lọc ưu tiên/tìm kiếm đang bật trên bảng (`filteredTasks` tính ở client `:164-177`, số lấy từ server `route.ts:35-46`). Prompt không nói số phải theo bộ lọc hay tổng dự án. Lựa chọn: (a) giữ tổng dự án — chip là thống kê của dự án; (b) tính lại theo `filteredTasks` — chip khớp danh sách đang thấy, nhưng phải đổi nguồn số sang client. Không chặn merge nếu chọn (a).

## Flows

- F1 `/projects/[id]` mở lần đầu — risk high — đọc `tagBreakdown` từ state khởi tạo — K1 — không ghi.
- F2 `/projects/[id]` tạo task có nhãn qua modal `Tạo task` — risk medium — `notifyDataChanged` → `loadBoard` → refetch tag-breakdown — K2, K3 — ghi qua `POST /api/tasks` (route sẵn có, không bị sửa).
- F3 `/projects/[id]` lọc ưu tiên + tìm nhanh — risk low — không đổi — K4.
- F4 `/projects/999999` — risk low — nhánh `notFoundError || !project` — K5.

## Điểm đăng ký và vùng ảnh hưởng

- R1 `src/components/kanban/KanbanBoardClient.tsx:120-151` — cùng bộ fetch anh em nhưng thiếu tag-breakdown — cần case runtime mở trang lần đầu → E2E-01 FAIL (PR-01).
- R2 `README.md:56-69` — bảng endpoint liệt kê toàn bộ API nhưng thiếu `GET /api/projects/[id]/tag-breakdown` — không ảnh hưởng hành vi runtime; nên bổ sung tài liệu.
- impact `GET /api/projects/[id]/tag-breakdown` @ `src/components/kanban/KanbanBoardClient.tsx:90` — không ảnh hưởng vì đây là consumer duy nhất, route mới.
- impact `KanbanBoardClient` @ `src/app/projects/[id]/page.tsx:16` — không ảnh hưởng vì chỉ dùng ở trang chi tiết dự án; đã phủ bởi E2E-01..05.
- impact `loadBoard` @ `src/components/kanban/KanbanBoardClient.tsx:153-156,662` — được gọi bởi sự kiện `pulseboard:data-changed` và `TaskDrawer.onTaskUpdated`; cả hai đều refetch tag-breakdown nên số cập nhật sau thao tác — E2E-02 PASS.
- impact `tags`, `task_tags`, `tasks` @ `src/lib/db.ts:346-361` (`hydrateTasks`) — chỉ đọc, không đổi schema; nhãn trên task card vẫn lấy từ `hydrateTasks` — E2E-03 PASS.

## Nghi vấn

- H1 `src/app/api/projects/[id]/tag-breakdown/route.ts:35-46` — N+1 query: 1 query project + 1 query toàn bộ tags + 1 query đếm cho mỗi tag (8 query với 6 nhãn). Chứng minh bằng: đo `response-time`/request count (performance signal), không phải lỗi đã chứng minh ở quy mô hiện tại.
- H2 `src/app/api/projects/[id]/tag-breakdown/route.ts:34-44` — trả mọi nhãn toàn cục, kể cả nhãn không thuộc dự án; số chip tăng theo số nhãn của hệ thống, không theo dự án. Chứng minh bằng: tạo thêm nhãn rồi mở lại — chưa có ngưỡng sản phẩm, không phải lỗi.
- H3 `src/components/kanban/KanbanBoardClient.tsx:374-388` — chip chỉ có text + số, không có `aria-label`/vai trò nhóm; screen reader đọc "UI/UX4". Chứng minh bằng: keyboard/screen-reader thủ công — cần người dùng đánh giá.

## Preflight

- Không có flag/biến môi trường mới. Runtime dùng recipe production trong `.runtime-e2e/perf/project-runtime.prod.md` (xem lý do ở `validate/report.md` mục "Lỗi do test hoặc môi trường").

## Câu hỏi

- K6: nhãn không có task trong dự án nên hiện với số 0 (mặc định đã chọn) hay ẩn hẳn?
- PR-02: số theo nhãn là tổng dự án hay theo bộ lọc đang bật?

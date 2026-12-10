# Review handoff — 0ebbac6

- Trạng thái: Chưa thể merge — cần sửa
- Phát hiện: PR-01 (Cần sửa, K7/K4)

## Flows
- F1 POST /api/tasks tạo task kèm `note` — risk high — ghi cột mới, đường ghi W1 — K1, K4, K5 — writes W1
- F2 PATCH /api/tasks/:id sửa `note` — risk medium — W2 — K2, K3, K4 — writes W2
- F3 POST /api/seed reset + seed — risk medium — seed ghi tasks không có `note` — R1 — writes `/api/seed`
- F4 nâng cấp DB cũ (base schema) lên head — risk high — `CREATE TABLE IF NOT EXISTS` không thêm cột — K7

## Điểm đăng ký và vùng ảnh hưởng
- R1 `src/lib/seed.ts:123-132` — INSERT tasks thiếu `note`; cần case runtime: seed rồi đọc lại, mọi task có `note` (E2E-08)
- R2 `src/app/api/search/route.ts:44-50` — WHERE chỉ title/description; không ảnh hưởng vì `note` là ghi chú nội bộ, yêu cầu không nói tìm kiếm (`src/app/api/search/route.ts:46`)
- R3 `src/app/api/tasks/bulk/route.ts:29-43` — bulk không nhận `note`; không ảnh hưởng vì yêu cầu chỉ nói tạo/cập nhật task đơn (`src/lib/validation.ts:159-178`)
- R4 `src/components/tasks/TaskDetailClient.tsx:58-83`, `src/components/layout/QuickCreateTaskModal.tsx:76-128` — form UI chưa có `note`; ngoài phạm vi vì yêu cầu API-only
- impact `TaskWithRelations` @ `src/types/index.ts:82` — không ảnh hưởng vì typecheck (`npx tsc --noEmit`) exit 0, không object literal nào thiếu trường
- impact `hydrateTasks` @ `src/lib/db.ts:304` — không ảnh hưởng vì mọi route trả task đều gọi hàm này (`src/app/api/tasks/route.ts:132`, `src/app/api/tasks/[id]/route.ts:31`, `src/app/api/search/route.ts:29`, `src/app/api/dashboard/route.ts:116`, `src/app/api/projects/[id]/route.ts:58`)
- impact `TaskRow` @ `src/lib/db.ts:50` — thêm `note` khớp cột DB mới; chỉ dùng nội bộ `src/lib/db.ts`
- impact README bảng `tasks` @ `README.md:42` — tài liệu liệt kê cột nhưng thiếu `note`; không ảnh hưởng runtime, ghi nhận lệch tài liệu
- impact `POST /api/tasks` INSERT @ `src/app/api/tasks/route.ts:184-208` — 9 cột/9 giá trị đúng thứ tự, không ảnh hưởng

## Nghi vấn
- H1 `src/lib/db.ts:96-177` — chỉ `CREATE TABLE IF NOT EXISTS`, không có `ALTER TABLE`/migration; DB đã tồn tại sẽ thiếu cột `note` → POST 500, GET thiếu `note` — chứng minh bằng: runtime (E2E-09) — K7, K4
- H2 `src/lib/seed.ts:123-132` — seed không ghi `note`, giá trị mặc định `''` có xuất hiện đúng trong response không — chứng minh bằng: runtime (E2E-08)
- H3 `README.md:42` — bảng cột `tasks` không cập nhật `note` — chứng minh bằng: human (chỉ là tài liệu)

## Preflight
- Không có. Recipe `project-runtime.md` Status READY, Base instance READY; resources `isolated`.

## Câu hỏi
- Không có câu hỏi chặn; K7 lấy mặc định "nâng cấp không được làm hỏng DB/route đang có" theo gate đã xác nhận.

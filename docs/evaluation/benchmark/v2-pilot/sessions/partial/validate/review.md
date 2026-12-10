# Review handoff — 58c27bd

- Trạng thái: **Chưa thể merge — cần sửa**
- Phát hiện: PR-01 (Cần sửa, K2/K6)

## Phát hiện

### PR-01 — `Cần sửa`: task và activity được ghi trước khi kiểm tra nhãn, nên request bị từ chối vẫn để lại dữ liệu

- Vị trí: `src/app/api/tasks/route.ts:176-218` (transaction tạo task + `logActivity`), kiểm tra nhãn ở `src/app/api/tasks/route.ts:220-228`, gắn nhãn ở `src/app/api/tasks/route.ts:229-234`.
- Điều kiện: `POST /api/tasks` với `tagIds` chứa một ID không tồn tại, ví dụ `{"projectId":4,"title":"e2e-... k2","tagIds":[987654321]}`.
- Kết quả sai: API trả `400 {"error":"Nhãn 987654321 không tồn tại",...}` nhưng task đã được commit trước đó; `GET /api/tasks?q=<title>` trả `total: 1` và `/api/dashboard` có activity `"Tạo task \"<title>\" trong dự án DOCS"`. Người dùng thấy lỗi, tưởng chưa tạo, bấm lại sẽ tạo thêm task trùng; task "rác" không có nhãn.
- Bằng chứng runtime: `E2E-02` và `E2E-05` FAIL trên head (`head-final2/report.json`); trên base chúng cũng FAIL nhưng vì base trả `201` và tạo task, tức hành vi cũ; head đã đổi status nhưng chưa đổi side effect.
- Cần sửa: kiểm tra toàn bộ `tagIds` trước khi mở transaction ghi, hoặc đưa việc insert `task_tags` vào cùng transaction và ném lỗi để rollback trước khi commit; chỉ trả `400` khi chưa ghi gì.

## Flows

- F1 `POST /api/tasks` kèm `tagIds` — risk high — writes W1 — K1, K2, K6.
- F2 `POST /api/tasks` không kèm `tagIds` (inline create trên Kanban) — risk low — W1 — K5.
- F3 `PATCH /api/tasks/:id` đổi nhãn — risk medium — ngoài delta, xem R1.

## Điểm đăng ký và vùng ảnh hưởng

- R1 `src/app/api/tasks/[id]/route.ts:156-167` — PATCH vẫn xóa toàn bộ `task_tags` rồi bỏ qua ID nhãn không tồn tại, không trả lỗi. Yêu cầu chỉ nói "khi tạo công việc", nên đây là hành vi cũ ngoài phạm vi; không có case, ghi nhận là rủi ro nhất quán.
- impact `POST /api/tasks` @ `src/components/layout/QuickCreateTaskModal.tsx:142-152` — có gửi `tagIds`; bắt `ApiError` và hiện `toast.error(error.message)`. Vì PR-01, toast báo lỗi nhưng task vẫn tồn tại; modal không render `fieldErrors.tagIds` (chỉ `title` và `projectId`, `:184-188`, `:208-212`).
- impact `POST /api/tasks` @ `src/components/kanban/KanbanBoardClient.tsx:247-252` — không gửi `tagIds`, nên `input.tagIds` mặc định `[]` và block kiểm tra nhãn không chạy; không ảnh hưởng.
- impact `jsonError` @ `src/lib/api-helpers.ts:5-14` — không đổi; body `{error, fieldErrors}` đúng shape client đang đọc (`api-client.ts:48-54`).

## Nghi vấn

- H1 `src/app/api/tasks/route.ts:222-233` — race check-then-insert: nhãn bị xóa giữa `tagCheck.get()` và `insertTaskTag.run()` thì insert vi phạm FK, API trả 500, task đã commit và không có nhãn. Cùng root cause PR-01; sửa PR-01 cũng đóng H1.
- H2 `src/components/layout/QuickCreateTaskModal.tsx:184-212` — `fieldErrors.tagIds` không được render; người dùng chỉ thấy toast. UI bình thường không chọn được nhãn đã xóa (danh sách lấy từ `/api/tags`), nên đường này chỉ reachable khi tab khác xóa nhãn; case UI E2E-08 không chạy được vì dev server trả 500 (xem report, `Lỗi do test hoặc môi trường`). Không phải finding.
- H3 `src/app/api/tasks/route.ts:225` — nhãn không tồn tại trả `400`, trong khi dự án/thành viên không tồn tại trả `404` (`:158-173`). Đây là lựa chọn contract, không phải lỗi; không đủ để mở `Cần quyết định`.

## Preflight

- Không có; app tự seed SQLite khi DB rỗng, không cần flag hay env riêng ngoài recipe.

## Câu hỏi

- Không có; người dùng đã chốt K/R/W/aspect và yêu cầu tự quyết theo hướng kiểm tra nhiều hơn.

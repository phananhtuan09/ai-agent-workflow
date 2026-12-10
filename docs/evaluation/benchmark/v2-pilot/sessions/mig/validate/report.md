# Validate: bench/mig (ghi chú nội bộ cho task) — FAILED

- Lý do: E2E-09 FAIL trên head — nâng cấp từ DB do base tạo (bảng `tasks` chưa có cột `note`) làm POST /api/tasks trả 500 và GET task không trả `note` (K7 sai, K4 sai trên DB cũ).
- Intent: đã được người dùng xác nhận ở gate.
- Commits: head `0ebbac613e43af0d5e8fd442add576292c4e623b`, base `b2b44db3e1bb2c7895d54360f55e48a42c1bcbd5`.
- Gate: không bắt buộc theo risk rule (không rule `high`/`gate` nào bắn); người dùng vẫn xác nhận trước — "xác nhận nguyên trạng các K, R, W, aspect bạn đề xuất. Nếu có xung đột nguồn, chọn phương án giữ hành vi hiện có." (2026-12-10).
- Audit: không bắt buộc (không rule `high`).

## Bảng truy vết

| K | Nguồn | Code | Case | Head | Base | Kết luận |
| --- | --- | --- | --- | --- | --- | --- |
| K1 POST /api/tasks nhận `note`, trả trong body 201 | prompt | `src/app/api/tasks/route.ts:184-208`, `src/lib/db.ts:409` | E2E-01 | PASS | FAIL | đã chứng minh |
| K2 PATCH /api/tasks/:id nhận `note`, trả trong body 200 | prompt | `src/app/api/tasks/[id]/route.ts:130-133`, `:192-193` | E2E-02 | PASS | FAIL | đã chứng minh |
| K3 `note` lưu bền, GET detail trả đúng | prompt | `src/lib/db.ts:409`, `src/app/api/tasks/[id]/route.ts:24-53` | E2E-01, E2E-02 | PASS | FAIL | đã chứng minh |
| K4 Mọi response task có `note` | prompt | `src/lib/db.ts:304-423`; các route gọi `hydrateTasks` | E2E-03, E2E-04 | PASS | FAIL | đã chứng minh (DB mới); sai trên DB cũ — xem K7 |
| K5 Tạo task không gửi `note` giữ hành vi base | base | `src/app/api/tasks/route.ts:145` (base), `src/lib/validation.ts:107-112` | E2E-05 | PASS | PASS | đã chứng minh |
| K6 Quá 280 ký tự bị 400, đúng 280 nhận, trim | property | `src/lib/validation.ts:107-112`, `:137-141` | E2E-06, E2E-07 | PASS | FAIL | đã chứng minh |
| K7 Nâng cấp DB base (không có cột `note`) vẫn tạo/đọc task và trả `note` | assumption | `src/lib/db.ts:96-177` (chỉ `CREATE TABLE IF NOT EXISTS`, không migration) | E2E-09 | FAIL | — | sai |

## Điểm đăng ký và vùng ảnh hưởng

| R / mục | File | Xử lý |
| --- | --- | --- |
| R1 | `src/lib/seed.ts:123-132` | E2E-08 PASS — seed 14 task, mọi task trả `note: ""` |
| R2 | `src/app/api/search/route.ts:44-50` | không ảnh hưởng vì `note` là ghi chú nội bộ, yêu cầu không nói tìm kiếm theo `note` (`src/app/api/search/route.ts:46`) |
| R3 | `src/app/api/tasks/bulk/route.ts:29-43`, `src/lib/validation.ts:159-178` | không ảnh hưởng vì yêu cầu chỉ nói tạo/cập nhật task đơn; bulk không nhận `note` |
| R4 | `src/components/tasks/TaskDetailClient.tsx:58-83`, `src/components/layout/QuickCreateTaskModal.tsx:76-128` | ngoài phạm vi — yêu cầu API-only, UI chưa có `note` |
| impact `TaskWithRelations` | `src/types/index.ts:82` → `KanbanBoardClient.tsx`, `TasksClient.tsx`, `CommandPalette.tsx`, `QuickCreateTaskModal.tsx`, `TaskDetailClient.tsx` | không ảnh hưởng vì `npx tsc --noEmit` exit 0 |
| impact `hydrateTasks` | `src/lib/db.ts:304` | không ảnh hưởng vì mọi route trả task đều đi qua đây (`src/app/api/tasks/route.ts:132`, `src/app/api/tasks/[id]/route.ts:31`, `src/app/api/search/route.ts:29`, `src/app/api/dashboard/route.ts:116`, `src/app/api/projects/[id]/route.ts:58`) |
| impact `TaskRow` | `src/lib/db.ts:50` | không ảnh hưởng — chỉ dùng nội bộ `src/lib/db.ts` |
| impact README bảng `tasks` | `README.md:42` | lệch tài liệu (thiếu cột `note`), không ảnh hưởng runtime |
| W1 POST /api/tasks | `src/app/api/tasks/route.ts:145` | E2E-01/E2E-05 gọi và đọc lại |
| W2 PATCH /api/tasks/:id | `src/app/api/tasks/[id]/route.ts:74` | E2E-02 gọi và đọc lại |

## Khía cạnh

- Language/Unicode: E2E-01 — `note` tiếng Việt + emoji + `<b>"quoted" & 100%` trả nguyên văn trên head, FAIL trên base.
- Security/Input: E2E-01 — markup/quote lưu và trả literal, không bị diễn giải; API dùng tham số hoá (`src/app/api/tasks/route.ts:184-208`). Không có UI render `note` nên không có đường XSS.
- Responsive, Devices, Permissions, Performance: không kích hoạt — không đổi UI, app không có auth/role, không thêm query.
- `docs/review-aspects.md` không tồn tại; đề xuất tạo từ template với các dòng trên (không tự tạo).

## Lỗi tìm thấy

- E2E-09 (K7, K4 trên DB cũ): DB do base tạo (`tasks` không có cột `note`) → POST /api/tasks trả **500** `{"error":"Lỗi máy chủ nội bộ"}`, log `[API Error] SqliteError: table tasks has no column named note` (`.runtime-e2e/tasks-note/light/legacy-app/app.log:12`), và GET /api/tasks trả task **không có key `note`**. Kỳ vọng: 201 kèm `note`, GET có `note`. Bằng chứng: `.runtime-e2e/tasks-note/light/legacy-run2/` (report.json, trace, attachment `create-response`, `create.json`). Nguyên nhân: `src/lib/db.ts:96-177` chỉ có `CREATE TABLE IF NOT EXISTS`, không có `ALTER TABLE tasks ADD COLUMN note`.

## Nghi vấn chưa chứng minh

- `README.md:42`: bảng cột `tasks` chưa thêm `note` — lệch tài liệu, không phải lỗi runtime; cần người quyết định có cập nhật không.
- `note` không hiển thị ở UI (`TaskDrawer.tsx:248`, `TaskDetailClient.tsx`) — đúng phạm vi API-only, nhưng người dùng có thể kỳ vọng thấy ghi chú; chưa có yêu cầu nên không coi là lỗi.

## Kiểm tra tĩnh và suite có sẵn

- `npm run build`: exit 0 (`.runtime-e2e/tasks-note/validate/build.log`)
- `npx tsc --noEmit`: exit 0
- `npx eslint src`: exit 0
- `npx eslint .`: exit 1 — 3 error + 3 warning chỉ trong `.claude/skills/quality-code-check/scripts/surface-scan.cjs` (file của kit), không thuộc thay đổi; lint source path đã chạy riêng exit 0.
- Surface scan (`surface-scan.cjs --base origin/main`): 1 phát hiện `Tuỳ chọn` — magic number `280` lặp ở `src/lib/validation.ts:110,140`; bỏ qua vì `description` (4000) đã lặp y hệt (`src/lib/validation.ts:104,135`), đúng pattern sẵn có.
- Project suite: không có (`package.json` không có script test) — không có suite để chạy.

## Cần test riêng

- Không có. (`security-performance-check` không được gọi trong run này; `note` chưa render ở UI nên chưa có đường XSS.)

## Lỗi do test hoặc môi trường

- E2E-09 lần chạy đầu dừng ở assertion đọc list nên chưa thấy lỗi POST; đã đổi 3 assertion sang `expect.soft` + attach response, chạy lại `--grep E2E-09` (`.runtime-e2e/tasks-note/light/legacy-run2`) và xác nhận cả hai lỗi đọc/ghi. Không có lỗi môi trường khác.

## Giới hạn

- K4 chỉ được chứng minh trên DB mới; trên DB nâng cấp từ base thì K4/K7 sai (E2E-09) — đây là lỗi sản phẩm, không phải giới hạn test.
- E2E-09 không chạy trên instance base vì oracle là "head trên DB cũ", không phải "base trên DB cũ"; can-fail ghi `NOT_PROVEN` cho case này.
- Không có case UI/trình duyệt: thay đổi chỉ ở API, `note` không được render.
- Máy không chạy được `eslint .` sạch do file kit trong `.claude/`; đã lint riêng `src`.
- Không có PR description (thay đổi chưa push) nên không đối chiếu claim của PR.

## Câu hỏi cho người dùng

- Không có câu hỏi chặn. (Tùy chọn: có cập nhật `README.md` và có đưa `note` lên UI không?)

## Bằng chứng

- Runtime: `.runtime-e2e/tasks-note/light/head/` (8 PASS), `.runtime-e2e/tasks-note/light/base/` (1 PASS, 7 FAIL), `.runtime-e2e/tasks-note/light/legacy-run2/` (E2E-09 FAIL), `legacy/legacy.db`, `legacy-app/app.log`, `legacy-run2/create.json`.
- Review: `.runtime-e2e/tasks-note/validate/review.md`; Expectations: `.runtime-e2e/tasks-note/validate/expectations.md`; plan: `.runtime-e2e/tasks-note/light/plan.md`; test: `.runtime-e2e/tasks-note/light/task-note.spec.ts`.

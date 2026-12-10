# Validate: bench/ctrl — PASSED

- Lý do: mọi K (trừ K13 chốt ngoài phạm vi) và mọi R đều được chứng minh bằng case hoặc disposition; không case nào FAIL trên head, không phát hiện `Cần sửa`.
- Intent: đã được người dùng xác nhận ở gate.
- Commits: head `1c406e4`, base `b2b44db`
- Gate: không bắt buộc (không rule `high`/`gate` nào bật); trả lời trước của người dùng: "xác nhận nguyên trạng các K, R, W, aspect bạn đề xuất…"
- Audit: không bắt buộc (không rule `high`)

## Bảng truy vết

| K | Nguồn | Code | Case | Head | Base | Kết luận |
| --- | --- | --- | --- | --- | --- | --- |
| K1 | prompt | `src/lib/constants.ts:21`; `KanbanBoardClient.tsx:407` | E2E-01 | PASS | FAIL | đã chứng minh |
| K2 | prompt | `TasksClient.tsx:351-354,438` | E2E-02 | PASS | FAIL | đã chứng minh |
| K3 | prompt | `TaskDetailClient.tsx:495` | E2E-03 | PASS | FAIL | đã chứng minh |
| K4 | prompt | `TaskDrawer.tsx:270` | E2E-04 | PASS | FAIL | đã chứng minh |
| K5 | prompt | `QuickCreateTaskModal.tsx:246` | E2E-05 | PASS (rerun sau khi sửa locator) | FAIL | đã chứng minh |
| K6 | prompt | `DashboardClient.tsx:315,341,349` | E2E-06 | PASS | FAIL | đã chứng minh |
| K7 | prompt | `Badge.tsx:9` (dùng trong `CommandPalette.tsx:260`) | E2E-07 | PASS | FAIL | đã chứng minh |
| K8 | prompt, W1 | `src/app/api/tasks/[id]/route.ts:176` | E2E-08 | PASS | FAIL | đã chứng minh |
| K9 | prompt | 13 consumer của `TASK_STATUS_META` | E2E-01/04/06 + quét các trang | PASS | FAIL | đã chứng minh |
| K10 | base | `src/lib/constants.ts:27-46` | E2E-09 | PASS | PASS | đã chứng minh (unchanged) |
| K11 | property | `TasksClient.tsx:351-354` | E2E-02 | PASS | FAIL (do nhãn, filter vẫn đúng) | đã chứng minh |
| K12 | base | `src/types/index.ts:3`; `src/lib/db.ts:123` | E2E-10 | PASS | PASS | đã chứng minh (unchanged) |
| K13 | assumption | không có migration/backfill trong diff | — | — | — | ngoài phạm vi (chốt giữ lịch sử) |

## Điểm đăng ký và vùng ảnh hưởng

| R / mục | File | Xử lý |
| --- | --- | --- |
| R1 | `src/lib/seed.ts:433-475` | không ảnh hưởng: không có chuỗi "Cần làm" trong seed; seed mới không sinh nhãn cũ |
| R2 | `src/app/api/tasks/[id]/route.ts:176`; `src/app/api/tasks/bulk/route.ts:57` | không ảnh hưởng cho lượt ghi mới (K8, E2E-11 PASS); bản ghi cũ giữ nguyên theo K13 |
| R3 | `src/app/api/dashboard/route.ts:124-127` | không ảnh hưởng vì API chỉ trả key `status`, label render ở client |
| impact `TASK_STATUS_META` | 13 file trong `src/` | không ảnh hưởng vì chỉ đọc `label`/class; không nơi nào so sánh chuỗi label |
| impact `TaskStatus`/DB | `src/types/index.ts:3`, `src/lib/db.ts:123` | không đổi; E2E-10 PASS cả head và base |

## Khía cạnh

- Responsive: E2E-12 PASS (@375px, `/projects/1` không tràn ngang).
- Language: không kích hoạt — dự án chỉ có tiếng Việt, không i18n.
- Permissions, Security, Performance, Devices: không kích hoạt (diff chỉ đổi string literal).
- Đề xuất: thêm `docs/review-aspects.md` cho dự án (hiện chưa có).

## Lỗi tìm thấy

- Không có.

## Nghi vấn chưa chứng minh

- `next dev` (webpack) phục vụ `/tasks/[id]` tải trực tiếp báo `Invalid or unexpected token` từ `app/layout.js`, trang không hydrate; production build + `next start` chạy đúng. Nghi lỗi chunk của dev server, không phải diff (diff chỉ đổi string literal); không đủ bằng chứng để coi là defect.

## Kiểm tra tĩnh và suite có sẵn

- `npm run typecheck`: exit 0
- `npm run lint` (toàn repo): exit 1 — 3 error `@typescript-eslint/no-require-imports` + 3 warning chỉ trong `.claude/skills/quality-code-check/scripts/surface-scan.cjs` (file của kit, không phải code dự án)
- `npx eslint src`: exit 0
- `npm run build`: exit 0 (head; base build `next build --webpack` cũng exit 0 trong worktree)
- Suite của dự án: không có script test trong `package.json`

## Cần test riêng

- Không có.

## Lỗi do test hoặc môi trường

- E2E-05 lần đầu FAIL do locator chọn select đầu tiên trong modal (là "Chọn dự án" thay vì trạng thái); sửa thành `select` thứ 3, rerun `--grep E2E-05` PASS (`light/head-e05/`).
- Dev server lỗi chunk (nêu trên) → chuyển sang production build/start cho cả head và base; ghi trong `light/recipe-*-prod.json`.

## Giới hạn

- K13/R2: không thể tạo bản ghi activity "tiền thay đổi" trên head; chốt theo hướng giữ hành vi hiện có, không case runtime.
- W2 (bulk) kiểm bằng request thẳng vào route `PATCH /api/tasks/bulk` thay vì UI bulk, do ngân sách thời gian; route là bề mặt thật, đọc lại qua `/api/dashboard`.
- Direct full load `/tasks/[id]` trên dev server không hydrate (môi trường); runtime dùng production.
- Không chạy suite nào của dự án vì dự án không cấu hình test script.

## Câu hỏi cho người dùng

- Không có.

## Bằng chứng

- Runtime: `.runtime-e2e/change-todo-label/light/head/html` (11 PASS + 1 test-mistake), `.runtime-e2e/change-todo-label/light/head-e05/html` (PASS), `.runtime-e2e/change-todo-label/light/base/html` (9 FAIL, 3 PASS), `summary.json` và `report.json` trong từng thư mục; trace tại `test-results/`.
- Review: `.runtime-e2e/change-todo-label/validate/review.md`; Expectations: `.runtime-e2e/change-todo-label/validate/expectations.md`; Scan: `.runtime-e2e/change-todo-label/validate/scan.md`; Plan: `.runtime-e2e/change-todo-label/light/plan.md`.

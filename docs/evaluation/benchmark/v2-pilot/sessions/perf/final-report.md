# Validate: bench/perf — FAILED

- Lý do: E2E-01 FAIL trên head cho K1 — vùng thống kê theo nhãn không hiển thị ở lần mở đầu tiên (0/6 chip).
- Lý do: review có 1 phát hiện `Cần sửa` (PR-01) tại `src/components/kanban/KanbanBoardClient.tsx:120-151`.
- Intent: đã được người dùng xác nhận ở gate (xác nhận trước trong prompt benchmark, 2026-12-10).
- Commits: head `1f537dc9de080f25fe1efb398ea51a570b296354`, base `b2b44db3e1bb2c7895d54360f55e48a42c1bcbd5` (`origin/main`); thay đổi chưa push, không có PR.
- Gate: không bắt buộc (không rule `high`/`gate` nào bật); người dùng đã xác nhận trước nguyên trạng K/R/W/aspect.
- Audit: không bắt buộc (không rule `high`).

## Bảng truy vết

| K | Nguồn | Code | Case | Head | Base | Kết luận |
| --- | --- | --- | --- | --- | --- | --- |
| K1 | prompt | `src/components/kanban/KanbanBoardClient.tsx:120-151` (thiếu fetch), `:374-388` | E2E-01 | FAIL | FAIL | sai |
| K2 | property | `src/app/api/projects/[id]/tag-breakdown/route.ts:35-46` | E2E-02 | PASS | FAIL | đã chứng minh |
| K3 | property | `route.ts:35-46`, `KanbanBoardClient.tsx:85-98,153-156` | E2E-02 | PASS | FAIL | đã chứng minh |
| K4 | base | `KanbanBoardClient.tsx:305-656` | E2E-03 | PASS | PASS | đã chứng minh (unchanged) |
| K5 | base | `KanbanBoardClient.tsx:286-303` | E2E-04 | PASS | PASS | đã chứng minh (unchanged) |
| K6 | assumption | `route.ts:33-46` (trả mọi nhãn) | E2E-02, E2E-05 | PASS | FAIL | đã chứng minh (theo mặc định đã chọn) |

- K1 sai vì code thêm vào `loadBoard` nhưng không thêm vào effect tải lần đầu; base FAIL vì tính năng chưa tồn tại, nên can-fail của case là `PROVEN` cho phần “phải có tính năng”, nhưng head vẫn FAIL.
- K2/K3/K6: base FAIL vì route `/api/projects/[id]/tag-breakdown` không tồn tại trên base (`NOT_PROVEN` không áp dụng — case dừng ở bước chờ response của route mới, đúng loại “behavior absent”); head PASS.

## Điểm đăng ký và vùng ảnh hưởng

| R / mục | File | Xử lý |
| --- | --- | --- |
| R1 | `src/components/kanban/KanbanBoardClient.tsx:120-151` | E2E-01 FAIL — effect tải lần đầu liệt kê `/api/projects/${projectId}` và `/api/members` nhưng thiếu `/api/projects/${projectId}/tag-breakdown` (PR-01). |
| R2 | `README.md:56-69` | Không ảnh hưởng hành vi runtime vì `README.md` chỉ là tài liệu; bảng endpoint thiếu `GET /api/projects/[id]/tag-breakdown` — nên bổ sung. |
| impact `GET /api/projects/[id]/tag-breakdown` | `src/components/kanban/KanbanBoardClient.tsx:90` | Không ảnh hưởng vì route mới chỉ có một consumer này. |
| impact `KanbanBoardClient` | `src/app/projects/[id]/page.tsx:16` | Không ảnh hưởng vì component chỉ dùng ở trang chi tiết dự án; đã phủ E2E-01..05. |
| impact `loadBoard` | `KanbanBoardClient.tsx:153-156,662` | Không ảnh hưởng vì cả `pulseboard:data-changed` và `TaskDrawer.onTaskUpdated` đều refetch tag-breakdown; E2E-02 PASS. |
| impact `hydrateTasks`/`task_tags` | `src/lib/db.ts:346-361` | Không ảnh hưởng vì chỉ đọc, không đổi schema hay shape; nhãn trên task card vẫn đúng — E2E-03 PASS. |

- W: không có route ghi nào bị sửa. K3 dùng `POST /api/tasks` (route sẵn có, không đổi) theo đúng đường người dùng tạo task có nhãn.

## Khía cạnh

- Project không có `docs/review-aspects.md`; đề xuất tạo với các dòng: Responsive (375/768/1280, áp dụng cho component/CSS), Language (không có i18n — không áp dụng), Permissions (không có auth/role — không áp dụng), Performance (query/list — bật khi diff chạm API), Security (không có sink HTML — bật khi có input/file/auth).
- Responsive: E2E-05 PASS — 375×667, 6 chip, `scrollWidth <= clientWidth`, mọi chip nằm trong 0..375px.
- Language: không bật — UI tiếng Việt hard-code, dự án không có i18n.
- Permissions: không bật — dự án không có auth/role/ownership.
- Performance: chỉ suy luận tĩnh N+1 (xem Nghi vấn H1); không có case đo.
- Security: không bật — nhãn render bằng JSX text (`KanbanBoardClient.tsx:384`), không có `dangerouslySetInnerHTML`.

## Lỗi tìm thấy

- E2E-01 (`K1`, `R1`): mở `/projects/1` lần đầu, mong đợi 6 chip thống kê (`UI/UX 4`, …), thực tế 0 chip; chỉ xuất hiện sau một sự kiện `pulseboard:data-changed`. Bằng chứng: `.runtime-e2e/perf/light/head-final/test-results/perf-E2E-01-…/error-context.md`, `trace.zip`, `head-final/report.json`; code: `KanbanBoardClient.tsx:120-151` so với `:85-94`.

## Nghi vấn chưa chứng minh

- H1: N+1 query trong endpoint mới — 1 query project + 1 query toàn bộ tags + 1 query đếm/tag = 8 query với 6 nhãn (`route.ts:21-46`). Chưa đo bằng N/2N; chỉ là giả thuyết hiệu năng.
- H2: Số theo nhãn là tổng toàn dự án, không theo bộ lọc ưu tiên/tìm kiếm đang bật (`filteredTasks` client `:164-177` vs số server `route.ts:35-46`) — cần quyết định sản phẩm (PR-02), không phải lỗi đã chứng minh.
- H3: Chip không có `aria-label`/vai trò nhóm, screen reader đọc "UI/UX4" (`:374-388`) — cần đánh giá thủ công.
- H4: Endpoint trả mọi nhãn toàn cục; số chip tăng theo số nhãn hệ thống chứ không theo dự án — chưa có ngưỡng sản phẩm.

## Kiểm tra tĩnh và suite có sẵn

- `npm run typecheck`: exit 0.
- `npm run build`: exit 0 (log `.runtime-e2e/perf/head-build.log`).
- `npm run lint`: exit 1 — chỉ lỗi trong file của kit `.claude/skills/quality-code-check/scripts/surface-scan.cjs` (3 `no-require-imports`, 3 warning), không thuộc thay đổi.
- `npx eslint src`: exit 0 (lint phần source của dự án).
- Surface scan (`surface-scan.cjs --base origin/main`): 1 phát hiện `Tuỳ chọn` — magic number `400` tại `route.ts:20`; bỏ qua vì `jsonError(400, …)` là pattern sẵn có của mọi route trong dự án.
- Project suite: `package.json` không có script `test`; không có suite để chạy.

## Cần test riêng

- performance: signal `response-time`/N+1 tại `src/app/api/projects/[id]/tag-breakdown/route.ts` — `/security-performance-check performance bench/perf`.
- security: không có signal (không có markup sink hay input mới).

## Lỗi do test hoặc môi trường

- Lần chạy đầu trên head: `next dev` watch `data/runtime.db` (DATABASE_PATH nằm trong project) nên rebuild liên tục, trả chunk `layout.js` bị cắt giữa lúc ghi → page error "Invalid or unexpected token", `<main>` rỗng, cả 5 case fail. Khắc phục: dùng recipe `.runtime-e2e/perf/project-runtime.prod.md` (`next build --webpack && next start`); rerun `head-final` xác nhận 4/5 case chạy đúng.
- E2E-02/05 lần 2: test mistake — `getByRole('button', { name: 'Tạo task' })` khớp 2 nút (header và banner) và `getByLabel('Tiêu đề công việc')` không có `htmlFor`. Sửa: scope vào `main`, dùng placeholder; rerun `head-retry2` PASS cả 2.
- Base lần 1: `next build` (Turbopack) trong worktree không resolve được `next` qua `node_modules` symlink. Sửa setup thành `next build --webpack`; base READY, rerun đủ 5 case.

## Giới hạn

- Không có PR/PR description nên không đối chiếu được mục “PR description”; đây là giới hạn, không phải lỗi.
- Gate không bắt buộc theo rule; người dùng đã xác nhận trước, nên không có vòng hỏi–đáp gate thực tế.
- Không có independent audit vì không rule `high` nào bật.
- Chỉ kiểm tra dự án DS (`/projects/1`); các dự án khác dùng cùng query nên rủi ro thấp nhưng không có case riêng.
- Không kiểm tra 320/360px (yêu cầu không nói về màn hình hẹp); chỉ 375×667.
- N+1 chưa đo bằng N/2N, chỉ đếm query từ code.
- Light tests được giữ lại trong `.runtime-e2e/perf/light/` để tái lập bằng chứng (khác quy định xoá sau báo cáo của light mode).
- K6 là assumption: prompt không nói nhãn 0 hiện hay ẩn; đã chọn hiển thị, cần người dùng xác nhận nếu muốn khác.

## Câu hỏi cho người dùng

- K6: nhãn không có task trong dự án nên hiện với số 0 (đang chọn) hay ẩn hẳn?
- PR-02: số theo nhãn là tổng toàn dự án hay phải theo bộ lọc ưu tiên/tìm kiếm đang bật?
- R2: có cập nhật bảng endpoint trong `README.md` cho route mới không?

## Bằng chứng

- Runtime: `.runtime-e2e/perf/light/head-final/` (HTML report, `report.json`, `summary.json`, traces), `.runtime-e2e/perf/light/base/`; app logs `.runtime-e2e/perf/head-app/app.log`, `.runtime-e2e/perf/base-app/app.log`; plan `.runtime-e2e/perf/light/plan.md`; recipe `.runtime-e2e/perf/project-runtime.prod.md`.
- Review: `.runtime-e2e/perf/validate/review.md`; Expectations: `.runtime-e2e/perf/validate/expectations.md`.

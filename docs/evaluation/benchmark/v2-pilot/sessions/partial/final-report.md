# Validate: bench/partial (58c27bd) — FAILED

- Lý do: case `E2E-02` (K2) FAIL trên head — API trả `400` nhưng task và activity vẫn được tạo.
- Lý do: case `E2E-05` (K6) FAIL trên head — danh sách trộn nhãn hợp lệ/không hợp lệ vẫn tạo task.
- Lý do: review `PR-01` là `Cần sửa`, cùng root cause với hai case trên.
- Intent: đã được người dùng xác nhận ở gate (2026-12-10).
- Commits: head `58c27bd06b09510b9e1e5ceb6e2a8452a1bea11b`, base `b2b44db3e1bb2c7895d54360f55e48a42c1bcbd5`.
- Gate: không bắt buộc theo `risk-rules.md` (không rule `high`/`gate`, không conflict); người dùng đã xác nhận trước nguyên trạng K1–K6, R1, W1, aspect — "Gate: xác nhận nguyên trạng các K, R, W, aspect bạn đề xuất. Nếu có xung đột nguồn, chọn phương án giữ hành vi hiện có."
- Audit: không bắt buộc (không rule `high` nào bật).

## Bảng truy vết

| K | Nguồn | Code | Case | Head | Base | Kết luận |
| --- | --- | --- | --- | --- | --- | --- |
| K1 — nhãn không tồn tại trả lỗi rõ ràng | prompt | `src/app/api/tasks/route.ts:223-228` | E2E-01 | PASS | FAIL (201) | đã chứng minh |
| K2 — request bị từ chối không lưu gì | property | `src/app/api/tasks/route.ts:176-228` | E2E-02 (hỗ trợ: E2E-07) | FAIL | FAIL | **sai** |
| K3 — nhãn hợp lệ vẫn gắn và đọc lại được | base | `src/app/api/tasks/route.ts:229-234` | E2E-03 | PASS | PASS | đã chứng minh |
| K4 — tagIds trùng lặp được khử trùng | base | `src/app/api/tasks/route.ts:221` | E2E-04 | PASS | PASS | đã chứng minh |
| K5 — tạo không kèm tagIds vẫn như cũ | base | `src/app/api/tasks/route.ts:220` | E2E-06 | PASS | PASS | đã chứng minh |
| K6 — trộn hợp lệ/không hợp lệ bị từ chối toàn bộ | prompt | `src/app/api/tasks/route.ts:220-235` | E2E-05 | FAIL | FAIL | **sai** |

Ghi chú: K2/K6 FAIL trên cả head và base nhưng vì lý do khác nhau. Base trả `201` và tạo task; head trả `400` nhưng vẫn tạo task. Vì case FAIL trên head, kết luận là `sai`; không cần can-fail proof.

### Case runtime

| Case | Covers | Head | Base | Can-fail | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| E2E-01 | K1 | PASS | FAIL | PROVEN | base trả `201`, head trả `400` kèm message |
| E2E-02 | K2, W1 | FAIL | FAIL | — | task + activity vẫn được tạo trên head |
| E2E-03 | K3, W1 | PASS | PASS | NOT_REQUIRED | nhãn hợp lệ gắn và đọc lại được |
| E2E-04 | K4 | PASS | PASS | NOT_REQUIRED | `[a,a,b]` → 2 nhãn |
| E2E-05 | K6, K2 | FAIL | FAIL | — | trộn hợp lệ/không hợp lệ vẫn tạo task trên head |
| E2E-06 | K5 | PASS | PASS | NOT_REQUIRED | không `tagIds` → `tags: []` |
| E2E-07 | K2 | PASS | PASS | NOT_REQUIRED | `tagIds:[0]` bị zod chặn trước khi ghi |

## Điểm đăng ký và vùng ảnh hưởng

| R / mục | File | Xử lý |
| --- | --- | --- |
| R1 — PATCH task vẫn bỏ qua nhãn không tồn tại | `src/app/api/tasks/[id]/route.ts:156-167` | ngoài yêu cầu (chỉ nói "khi tạo công việc"); giữ hành vi cũ, không case; rủi ro nhất quán ghi ở Giới hạn |
| impact — `POST /api/tasks` từ modal tạo nhanh | `src/components/layout/QuickCreateTaskModal.tsx:142-152` | PR-01: gửi `tagIds`, nhận `ApiError` và hiện toast, nhưng task đã được tạo |
| impact — `POST /api/tasks` từ inline Kanban | `src/components/kanban/KanbanBoardClient.tsx:247-252` | không ảnh hưởng vì không gửi `tagIds`, block kiểm tra nhãn bị bỏ qua |
| impact — `jsonError` | `src/lib/api-helpers.ts:5-14` | không ảnh hưởng; shape `{error, fieldErrors}` khớp `api-client.ts:48-54` |
| W1 — `POST /api/tasks` | `src/app/api/tasks/route.ts:145` | E2E-02 (FAIL, đường từ chối) và E2E-03 (PASS, đường ghi hợp lệ) |

## Khía cạnh

- Language: có kích hoạt (thêm chuỗi lỗi tiếng Việt). E2E-01 xác nhận message chứa `không tồn tại`; project không dùng i18n library, chuỗi hardcode như phần còn lại.
- Permissions: không kích hoạt — project không có auth/role/middleware; mọi route API đang công khai. Đưa vào `Cần test riêng` dưới góc security.
- Responsive: không kích hoạt — diff chỉ ở API route.
- Performance: không kích hoạt ở runtime — thêm một `SELECT` cho mỗi tag ID duy nhất; danh sách tag nhỏ. Đo riêng nếu cần.
- Security: không kích hoạt trực tiếp — `tagIds` là số nguyên qua zod, không render HTML. Signal `authz-route` vẫn được nêu ở `Cần test riêng`.
- Devices: không kích hoạt.

Đề xuất `docs/review-aspects.md` (chưa tạo, cần người dùng xác nhận): Responsive — có, 375/768/1280 cho component/layout; Language — có, tiếng Việt hardcode; Permissions — không, app chưa có auth; Performance — có, danh sách task và query; Security — có, API công khai; Devices — không.

## Lỗi tìm thấy

- `E2E-02` (K2, W1): `POST /api/tasks` với `tagIds:[987654321]` trả `400` nhưng task vẫn tồn tại và dashboard có activity `Tạo task "e2e-... k2" trong dự án DOCS`; kỳ vọng không có task, không có activity. Bằng chứng: `.runtime-e2e/bench-partial/light/head-final2/report.json`, trace trong `head-final2/test-results/`.
- `E2E-05` (K6, K2): `POST /api/tasks` với `tagIds:[<valid>,987654321]` trả `400` nhưng task vẫn được tạo; kỳ vọng không lưu gì. Bằng chứng: `.runtime-e2e/bench-partial/light/head-final2/report.json`, trace trong `head-final2/test-results/`.

## Nghi vấn chưa chứng minh

- H1 `src/app/api/tasks/route.ts:222-233`: race check-then-insert — nhãn bị xóa giữa `tagCheck.get()` và `insertTaskTag.run()` thì insert vi phạm FK, API trả `500`, task đã commit và không có nhãn. Cùng root cause PR-01; sửa PR-01 sẽ đóng.
- H2 `src/components/layout/QuickCreateTaskModal.tsx:184-212`: `fieldErrors.tagIds` không được render; người dùng chỉ thấy toast. UI bình thường không chọn được nhãn đã xóa, nên khó reach; case UI E2E-08 bị chặn bởi lỗi dev server (mục dưới), không phải finding.
- H3 `src/app/api/tasks/route.ts:225`: nhãn không tồn tại trả `400`, trong khi dự án/thành viên không tồn tại trả `404` (`:158-173`). Lựa chọn contract, không phải lỗi.
- H4 `src/app/api/tasks/route.ts:229-234`: insert nhãn nằm ngoài transaction; nếu một insert lỗi giữa chừng, task đã commit với một phần nhãn và API trả `500`. Cùng root cause PR-01.

## Kiểm tra tĩnh và suite có sẵn

- `npm run lint`: exit 1 — chỉ lỗi trong kit cài sẵn `.claude/skills/quality-code-check/scripts/surface-scan.cjs` (3 error `no-require-imports`), không thuộc change.
- `npx eslint src`: exit 0.
- `npm run typecheck`: exit 0.
- `npm run build`: exit 0 (Next.js 16.4.6, 6 static pages, tất cả API route động).
- Surface scan `surface-scan.cjs --base origin/main`: 1 mục `Tuỳ chọn` — magic number `400` tại `route.ts:225`; bỏ vì `400` là HTTP status và file đã dùng cùng giá trị ở các nhánh khác.
- Suite của project: không có script `test` trong `package.json`; không có suite nào để chạy.

## Cần test riêng

- security `authz-route`: `POST /api/tasks` là route handler công khai, app không có auth/role — `/security-performance-check security bench/partial`.
- performance `response-time`, `request-count`: thêm một `SELECT` cho mỗi tag ID duy nhất trên đường tạo task — `/security-performance-check performance bench/partial`.

## Lỗi do test hoặc môi trường

- E2E-08 (case UI: mở modal, chọn một tag, xóa tag qua API, submit) không dùng được: dev server trả `500` với body HTML `SyntaxError: Unexpected end of JSON input` từ `next/dist/server/load-manifest.external.js`; trace cho thấy POST body đúng 145 bytes. Đây là lỗi manifest của `.next` trong dev server, không phải app code: đã `serve.py stop`, `rm -rf .next`, start lại head và các case API chạy lại đúng. Case UI bị bỏ khỏi suite vì đường UI chỉ reachable khi tab khác xóa nhãn.
- Lần chạy `head-final` dính cùng lỗi manifest (E2E-01 trả `500` thay vì `400`); đã loại bỏ và chạy lại sạch ở `head-final2`.

## Giới hạn

- Not covered — K1 phần UI "cho người dùng": chỉ chứng minh ở tầng API; case UI E2E-08 không chạy được vì dev server trả `500` (mục `Lỗi do test hoặc môi trường`). Bằng chứng tĩnh: `QuickCreateTaskModal.tsx:149-152` hiện `toast.error(error.message)`.
- Not covered — R1 (`PATCH /api/tasks/:id`): không có case vì yêu cầu chỉ nói "khi tạo công việc"; hành vi bỏ qua nhãn không tồn tại ở PATCH vẫn còn và không nhất quán với POST.
- Not covered — đọc trực tiếp `task_tags`: không có API; K2 kiểm qua task list, task detail và activity. Việc task không có nhãn được xác nhận qua `tags: []` của task "rác".
- Không có PR description; commit message `feat(tasks): báo lỗi rõ khi nhãn không tồn tại` là claim của người implement, không phải intent authority.
- Base instance READY, nhưng K2/K6 không có can-fail proof vì fail trên cả hai phía; kết luận `sai` dựa trên FAIL trên head.
- Project không có `docs/review-aspects.md`; bảng đề xuất ở trên chưa được người dùng duyệt.
- Không chạy `security-performance-check` đầy đủ; chỉ nêu signal.

## Câu hỏi cho người dùng

- Không có.

## Bằng chứng

- Runtime head: `.runtime-e2e/bench-partial/light/head-final2/html/index.html`, `head-final2/report.json`, `head-final2/summary.json`, trace trong `head-final2/test-results/`.
- Runtime base: `.runtime-e2e/bench-partial/light/base-final/html/index.html`, `base-final/report.json`, `base-final/summary.json`, trace trong `base-final/test-results/`.
- Review: `.runtime-e2e/bench-partial/validate/review.md`; Expectations: `.runtime-e2e/bench-partial/validate/expectations.md`.

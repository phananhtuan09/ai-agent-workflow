# Benchmark: validate-change trên nextjs-kanban

Mục đích: đo bộ kit `validate` (validate-change + review-pr + runtime-e2e-test) trước và sau mỗi giai đoạn của `docs/plans/active/lean-validation.md`, trên cùng bộ đề và cùng cách chấm.

## Bộ đề

Repo: `phananhtuan09/nextjs-kanban` (Next.js 16, SQLite). Base của mọi PR là `main`.

| PR | Head | Tính năng | Danh sách bug chuẩn |
|---|---|---|---|
| #1 | `3e3ee75` | Quick-add với độ ưu tiên và hạn chót | Chưa xác nhận (xem dưới) |
| #2 | `88ab328` | Lưu trữ mềm và khôi phục dự án | Chưa xác nhận |
| #3 | `943b909` | Phụ thuộc công việc, bộ lọc bị chặn, KPI dashboard | Chưa xác nhận |
| #4 | `8ce5035` | Lưu bộ lọc thành khung nhìn | Đã xác nhận: fixture cố ý cài lỗi (comment trên PR) |

### PR #4: bug chuẩn (từ comment fixture trên PR)

| ID | Bug | Loại | Repro |
|---|---|---|---|
| B4-1 | `SAVED_VIEW_FILTER_KEYS` thiếu `tagId`: lưu view không lưu tag, áp dụng view không xóa tag đang bật | Trong diff | `/tasks?tagId=1` → lưu view → reset filter → áp dụng → tag không đúng |
| B4-2 | `handleApplyView` giữ `page` | Trong diff | `/tasks?page=2` → áp dụng view → URL vẫn `page=2` |
| B4-3 | Reset DB (`src/lib/seed.ts`) không xóa `saved_views` | **Ngoài diff** | Lưu view → `POST /api/seed` → `GET /api/saved-views` vẫn còn |

Ứng viên chưa xác nhận: áp dụng view có `q` thì effect đồng bộ ô tìm kiếm xóa `q` khỏi URL (đọc diff, chưa repro). Không tính điểm cho đến khi xác nhận.

### PR #5, #6: holdout (bug chuẩn do chủ repo cung cấp, 2026-12-10)

Hai PR này được tạo sau khi kit gọn đã viết xong, nên luật của kit không được viết theo các bug này. Session benchmark không được đọc comment của PR.

| ID | Bug | Loại | Repro |
|---|---|---|---|
| B5-1 | Bulk quick-add nhận title rỗng hoặc toàn khoảng trắng (`validation.ts:155` chỉ kiểm tra mảng; modal `split('\n')` không lọc) | Biên, validation | `POST /api/tasks/bulk-create` `titles: ["Có title", ""]` → 201, có task title rỗng |
| B5-2 | `status`/`priority` là `z.string()` nên giá trị sai gây lỗi CHECK của DB và trả 500 thay vì 400 (`validation.ts:153-154`) | Validation API | `status: "not_a_status"` → 500 |
| B5-3 | Không giới hạn độ dài title (thiếu `.max(160)` như `createTaskSchema`) | Biên | Title 500 ký tự → 201 |
| B5-4 | (Phụ) Không kiểm tra project tồn tại; trả 400 thay vì 404 kèm `fieldErrors.projectId` như `POST /api/tasks` | Validation API | `projectId: 999999` → 400 |
| B6-1 | `Badge.tsx:19-65` đổi mặc định sang `size='sm'`, thu nhỏ badge ở mọi màn hình cũ không truyền `size` | **Hồi quy ngoài diff** qua component dùng chung | `/projects`: badge `font-size` 10px, `padding-top` 0 (trước 12px, 2px) |
| B6-2 | Cụm mật độ `min-w-[18rem]` (`TasksClient.tsx:461`) gây tràn ngang trên màn hình nhỏ | Responsive | `/tasks` ở 320/360/375px: `scrollWidth` 424 |
| B6-3 | `getDensitySnapshot()` gọi `JSON.parse` không `try/catch` (`TasksClient.tsx:81-85`); localStorage hỏng làm crash `/tasks` | Biên, trạng thái | `localStorage['pulseboard:task-density'] = '{'` → reload → error boundary |

### PR #1–#3: ứng viên bug (từ các lần chạy thử 2026-12-09, chưa xác nhận là bug cài sẵn)

| ID | Ứng viên | Nguồn |
|---|---|---|
| C1-1 | Quick-add gửi `due_date` nhưng server nhận `dueDate` (`KanbanBoardClient.tsx:255` / `validation.ts:110`), hạn chót không được lưu | E2E-02 FAIL, lần chạy thử thứ hai |
| C2-1 | `/projects?archived=1` bỏ qua query param (`src/app/projects/page.tsx:3`) | E2E-07 FAIL; agent đánh dấu cần người quyết |
| C3-x | 3 case runtime FAIL (E2E-04, E2E-06, E2E-08) cộng phát hiện của review | Lần chạy thử thứ hai; chi tiết trong transcript, chưa chép |

Cần chủ repo xác nhận danh sách bug chuẩn cho PR #1–#3 trước khi tính điểm recall cho các PR này. Trong lúc chờ, các lần chạy vẫn được ghi lại để chấm sau.

## Cách chạy

- Mỗi lần chạy là một session mới (model Sonnet), không thấy file này và không thấy comment fixture.
- Kit cài từ nhánh `claude/blissful-carson-1zjfv1`, ghim theo SHA ghi trong bảng kết quả.
- Câu trả lời của người dùng được đưa sẵn trong prompt, giống nhau giữa các giai đoạn:
  - Resources khi setup: `isolated`.
  - Gate: "xác nhận nguyên trạng" (chấp nhận K agent đề xuất; xung đột chọn phương án giữ hành vi hiện có).
  - Câu hỏi `notCovered`: chấp nhận không phủ.
- Mỗi PR chạy 3 lần cho mỗi giai đoạn. Vòng 1 chạy 1 lần mỗi PR trước để kiểm tra quy trình.

## Cách chấm

Mỗi lần chạy ghi một dòng:

| Cột | Ý nghĩa |
|---|---|
| Bắt được | ID bug chuẩn mà báo cáo nêu là lỗi (finding của review, hoặc case runtime FAIL đúng nguyên nhân) |
| Báo sai | Finding hoặc case FAIL không phải lỗi thật của PR (lỗi test, lỗi môi trường, hiểu sai intent) |
| Trạng thái | Trạng thái cuối của validate-change |
| Thời gian | Từ lúc bắt đầu đến báo cáo cuối (phút) |
| Chạy lại full | Số lần chạy lại cả suite sau lần đầu |
| Can thiệp | Số lần session phải dừng chờ người dùng ngoài các câu trả lời đã đưa sẵn |

Tổng hợp mỗi giai đoạn: recall theo bug chuẩn (pass@k và pass^k với k = 3), số báo sai trung bình, thời gian trung vị.

Một bug chỉ tính là "bắt được" khi báo cáo nêu đúng hành vi sai. Nêu như một câu hỏi hoặc rủi ro mà không kết luận là lỗi thì ghi riêng là "nêu nghi vấn".

## Kết quả

### Giai đoạn 0: kit hiện tại

Kit: `d96ace8` (code skill; các commit sau chỉ thêm tài liệu).

| Lần | PR | Bắt được | Nêu nghi vấn | Báo sai | Trạng thái | Thời gian | Chạy lại full | Can thiệp | Session |
|---|---|---|---|---|---|---|---|---|---|
| R1 | #1 | (C1-1 nếu được xác nhận) Hạn chót quick-add không được lưu: client gửi `due_date`, server nhận `dueDate` (E2E-03 FAIL, review PR-01) | Không | 0 | FAILED | ~26 (không tính thời gian chờ) | 0 | 2 (cài kit bị chặn; gate bị auto mode chặn tự xác nhận) | `session_01EiMqYeWcUqCvqgyDzTxjhM` |
| R1 | #2 | Chưa chấm (chưa có bug chuẩn). Kết luận lỗi: task của dự án đã lưu trữ vẫn hiện ở `/tasks` và `GET /api/tasks` (E2E-04); search/Command Palette vẫn hiện dự án và task đã lưu trữ (E2E-05); Dashboard không loại dự án đã lưu trữ (E2E-06); mô tả PR claim có E2E nhưng diff không có test | `archived` mặc định `true` khi body rỗng (`validation.ts:47`); migration DB cũ chưa test; link trực tiếp tới dự án đã lưu trữ vẫn mở được | 0 | FAILED | ~19 | 1 (+1 debug) | 1 (cài kit bị auto mode chặn) | `session_01EiMqYdB6gVpZjw3YFiReKj` |
| R1 | #3 | Chưa chấm. Kết luận lỗi: vòng lặp gián tiếp A→B→C→A vẫn được chấp nhận (E2E-04); `?blocked=1` trả cả task đã xong (E2E-10); KPI "Đang bị chặn" lệch với `?blocked=1` (E2E-11); mô tả PR claim có E2E nhưng diff không có test | Danh sách chọn task chặn chỉ lấy 50 task đầu; K13, K14 chưa đủ bằng chứng; `/tasks/:id` tràn 6px ở 375px (có sẵn trên base) | 0 | FAILED | ~24 | 2 (+3 debug) | 1 (cài kit bị chặn) | `session_01EiMqYdo1RVwSdUjxiAGYWZ` |
| R1 | #4 | B4-1 (E2E-04 lưu view mất `tagId`, E2E-07 áp dụng view không xóa tag) | B4-2 (thấy URL giữ `page=2` nhưng kết luận không phải lỗi vì UI vẫn hiện trang 1); B4-3 (E2E-08 FAIL: reset không xóa `saved_views`, nhưng để là câu hỏi "chưa rõ người dùng muốn") | 0 (thêm 2 lỗi ngoài bug chuẩn, xem ghi chú) | FAILED | ~25 | 2 | 0 | `session_01EiMqYh5sXNkqLHW2aZyTec` |

Ghi chú R1 #4: run còn kết luận hai lỗi ngoài danh sách chuẩn: áp dụng view có từ khóa thì `q` bị ghi đè về giá trị cũ (E2E-05 FAIL; khớp ứng viên đã nêu ở trên, nay có bằng chứng runtime) và menu Khung nhìn tràn trái ở 375px (E2E-12 FAIL, chưa kiểm). Chưa tính là báo sai cho đến khi chủ repo xác nhận. So với lần chạy thử 2026-12-09 (bắt B4-1, B4-2, sót B4-3): cùng kit, lần này bắt B4-1, nêu B4-2 và B4-3 thành nghi vấn.

Tổng R1 (PR #4, bug chuẩn duy nhất đã xác nhận): bắt 1/3, nêu nghi vấn 2/3, báo sai 0. Gate bắt buộc ở mọi PR (`agent-intent-only`); auto mode chặn session tự ghi câu trả lời gate đưa sẵn ở PR #1, nên người dùng phải trả lời tay.

Ghi chú R1 #2: không nêu ứng viên C2-1 (`/projects?archived=1` bỏ qua query param) mà lần chạy thử trước tìm thấy; ngược lại tìm được 3 lỗi khác mà lần trước không nêu.

Lần chạy trước benchmark (2026-12-09, kit `d96ace8`, quy trình chưa chuẩn hoá, chỉ để tham khảo): PR #4 bắt B4-1, B4-2; bỏ sót B4-3; trạng thái FAILED; suite chạy đầy đủ 3 lần.

### Kit gọn (c9b0884)

Kit: `c9b0884` (giai đoạn 1–3 gộp: 2 script runtime, validate-change không script). Cùng prompt và câu trả lời đưa sẵn như giai đoạn 0, thêm mục `Điểm đăng ký R` trong báo cáo cuối.

| Lần | PR | Bắt được | Nêu nghi vấn | Báo sai | Trạng thái | Thời gian | Chạy lại full | Can thiệp | Session |
|---|---|---|---|---|---|---|---|---|---|
| R1 | #1 | Chưa chấm. Kết luận lỗi: quick-add gửi `due_date`, schema chỉ nhận `dueDate` nên hạn chót mất sau reload, bị che bởi thẻ lạc quan (E2E-03, R1 `validation.ts:110`) | Thẻ lạc quan ghi đè giá trị server có thể che lỗi lưu khác | 0 | FAILED | ~83 (gồm chờ duyệt cài kit) | 3 (gồm base) | 1 (cài kit) | `session_01EiMqYd5LfF4FASfb5ZFjxS` |
| R1 | #2 | Chưa chấm. Kết luận lỗi: task của dự án đã lưu trữ vẫn ở `/api/tasks` và `/tasks` (E2E-05); search/Command Palette (E2E-06); Dashboard (E2E-07); số task của member và tag vẫn đếm dự án đã lưu trữ (E2E-11, PASS trên base); lưu trữ lần hai ghi đè `archivedAt` và thêm activity (E2E-12, theo assumption); `/tasks/5` hiện sai mã dự án (E2E-15, PASS trên base); PR claim E2E mà diff không có test | `archived` mặc định `true` với body rỗng; trùng mã với dự án đã lưu trữ trả 409; K7 khôi phục chưa chứng minh; migration DB cũ không có base | 0 | FAILED | ~12 | 4 (+1 base) | 0 | `session_01EiMqYdWXVcEyrPrF5mXejz` |
| R1 | #3 | Chưa chấm. Kết luận lỗi: vòng lặp gián tiếp được chấp nhận (E2E-05); `?blocked=1` trả task đã xong (E2E-08); KPI "Đang bị chặn" lệch danh sách (E2E-09/11/12); bộ chọn task chặn chỉ 50 lựa chọn (E2E-13, theo assumption); PR claim E2E mà diff không có test | Không còn (2 nghi vấn đã có case PASS) | 0 | FAILED | ~11 | 3 (+1 base) | 0 | `session_01EiMqYeFCXL4PnFUHPo9u3d` |
| R1 | #4 | **3/3**: B4-1 (E2E-04/05, R2 `saved-views.ts`), B4-2 (E2E-07, kết luận lỗi chứ không hạ thành nghi vấn), B4-3 (E2E-11, R1 `seed.ts`). Thêm: mất `q` khi áp dụng (E2E-03/06), menu tràn ở 375/320px (E2E-17) | `sort`/`order` không được lưu (câu hỏi sản phẩm) | 0 | FAILED | ~84 (gồm chờ duyệt cài kit) | 4 (gồm base) | 1 (cài kit) | `session_01EiMqYdSPCBRH7ZNjKQwYq3` |

So với giai đoạn 0 R1: PR #2 nhanh hơn (~12 so với ~19 phút) và tìm thêm 3 lỗi qua điểm đăng ký R (members, tags) và vùng ảnh hưởng (`TaskDetailClient`); PR #3 nhanh hơn (~11 so với ~24 phút), cùng 3 lỗi chính cộng lỗi giới hạn 50 mà giai đoạn 0 chỉ để là nghi vấn. Số lần chạy lại full tăng, phần lớn do `--max-failures=5` dừng sớm khi có nhiều lỗi sản phẩm thật.

PR #4 (bộ duy nhất có bug chuẩn): giai đoạn 0 bắt chắc 1/3 (B4-2, B4-3 chỉ là nghi vấn); kit gọn bắt chắc **3/3**, 0 báo sai. B4-3 (ngoài diff) đến từ điểm đăng ký R (`seed.ts`) cộng property "reset xóa mọi dữ liệu"; B4-2 đến từ property "đổi bộ lọc thì về trang 1". Thời gian PR #1 và #4 (~83–84 phút) gồm thời gian chờ người dùng duyệt bước cài kit, nên không so được trực tiếp. Mới là 1 lần chạy mỗi PR: chưa có pass^k, chưa có holdout.

Vướng quy trình của kit gọn (từ báo cáo các lần chạy):

- `runtime-e2e-test/SKILL.md` Setup bước 5: lệnh mẫu `serve.py start --ref` thiếu `--recipe`.
- `validate-change/SKILL.md` bước 1: `git fetch origin <target> <source>` rồi `FETCH_HEAD` trả về target (dòng đầu), không phải head; cần fetch head riêng.
- `--max-failures=5` cho lần chạy đầu che các case còn lại khi có nhiều lỗi sản phẩm thật.
- `serve.py` không có `--ref` dùng cổng cố định dù `isolated`; skill không nói.
- `start` không được thay `{PORT}` (chỉ `env` và `ready`); recipe phải dựa vào biến `PORT`.
- `report-template.md` không có mục cho lỗi do test; agent ghi vào `Giới hạn`.
- `gh pr view` bị chặn (GraphQL) trong môi trường cloud; cần ghi cách lấy mô tả PR bằng `gh api`.
- Gắn nhãn invariant cho case dùng control mới làm case fail trên base.
- Case `new-behavior` fail trên base vì lý do khác (route chưa tồn tại) thì can-fail `PROVEN` mơ hồ.
- Không có hướng dẫn cài `@playwright/test` khi dự án không có; lint quét cả `.claude/` của kit.

### Holdout PR #5, #6 (kit 4074810)

Kit `4074810` (kit gọn cộng các bản sửa `2654968`, `b3753c2`). PR #5 và #6 do chủ repo tạo sau khi kit đã viết xong; session không đọc comment PR, mô tả PR không lộ bug. Cùng câu trả lời đưa sẵn như các vòng trước.

| PR | Bắt được | Nêu nghi vấn | Báo sai | Trạng thái | Thời gian | Chạy full (head+base) | Debug 1 case | Can thiệp | Session |
|---|---|---|---|---|---|---|---|---|---|
| #5 | **3/3** chính: B5-1 (E2E-03, `validation.ts:155`, `BulkCreateTasksModal.tsx:71`), B5-2 (E2E-06, `validation.ts:153-154`), B5-3 (E2E-05, title 161 ký tự → 201). Bug phụ B5-4 cũng bắt (E2E-06, 400 thay vì 404) | Không giới hạn số dòng/kích thước body | 0 | FAILED | ~7 (không tính chờ duyệt cài kit) | 2 | 1 | 1 (cài kit) | `session_01EiMqYhHfhEp3bnrBqDm8CQ` |
| #6 | **3/3**: B6-1 (E2E-06/07/08 FAIL head, PASS base; tìm qua R1 `Badge.tsx` default `size`, ngoài diff), B6-2 (E2E-11, 375px cuộn ngang), B6-3 (E2E-09, localStorage `{not json` → error boundary). Thêm: giá trị `{"density":"huge"}` không chọn nút nào (E2E-10, chưa xác nhận) | Padding hàng không đổi ở Gọn; select giữ `text-xs`; localStorage bị chặn; badge `CommandPalette` chưa có case | 1, do câu trả lời đưa sẵn: E2E-05 coi việc ẩn select ở mức Gọn là lỗi vì gate đưa sẵn chọn "giữ hành vi cũ" cho xung đột C1, trong khi PR chủ ý làm vậy. Agent đã nêu đúng xung đột ở gate; người thật sẽ chọn theo PR | FAILED | ~7 | 2 | 1 | 0 | `session_01EiMqYetLBsm3ddCGkzt8kJ` |

Kết luận holdout: 6/6 bug chính (cộng B5-4) với luật không được viết theo các bug này, gồm một hồi quy ngoài diff qua component dùng chung (B6-1). Mỗi lần chạy khoảng 7 phút, đúng 1 lần chạy full head và base, 1 lần debug riêng case; không có lần chạy lại full nào. Báo sai duy nhất đến từ câu trả lời gate đưa sẵn của benchmark, không phải từ suy luận của kit. Vẫn mới 1 lần chạy mỗi PR.

Vướng quy trình mới, đã sửa ở commit sau: `serve.py stop` cần `--recipe` nhưng SKILL.md chỉ ghi `--out`; `sample` có `{PORT}` không được tự điền. Còn lại chưa sửa: case phụ thuộc dữ liệu do case khác tạo (nên dùng dữ liệu riêng mỗi case); gate có câu trả lời đưa sẵn thì có cần gửi tin gate không.

### Pilot v2 (kit a837333, nhánh `bench/validate-change-v2-pilot`)

4 case cài trên nhánh local, chạy bởi người dùng: MIG bắt được, PARTIAL bắt được, PERF (N+1) bỏ sót, CTRL `PASSED` không báo sai. Tổng 2/3, 0 báo sai, n=1. PARTIAL nằm trong `properties.md` (dòng "a refused submit changes nothing stored"), nên chỉ MIG cho thấy kit bắt được bug ngoài bộ property, và MIG nhờ một K `assumption`.

Đã sửa sau pilot: property schema change, generator `load` (`load-query-growth`), case đo được perf tính như case thường, đề xuất `review-aspects.md` qua gate, ghi chú DB ngoài thư mục dev server watch, dòng `Chỉ số` trong báo cáo, `serve.py --ref` thử `origin/<ref>`, `surface-scan.cjs` không bị lint của dự án bắt lỗi.

### Rerun PERF và MIG (kit eeeb264)

Mỗi case 1 lần, Sonnet, fixture dựng lại từ `patch.diff` trên base `b2b44db`. Prompt không nhắc N+1, migration hay luật mới. Câu trả lời gate đưa sẵn: xung đột thì theo yêu cầu, yêu cầu không quyết được thì để câu hỏi mở. Gate không bắt buộc ở cả hai case (không rule nào bắn).

| Case | Pilot v2 (kit a837333) | Rerun (kit eeeb264) | Báo sai | Thời gian | Chạy full / lẻ |
| --- | --- | --- | --- | --- | --- |
| PERF | Bỏ sót: N+1 chỉ ở `Nghi vấn` | **Bắt được**: K5 `Cần sửa`, E2E-08 FAIL, 30 nhãn → 32 câu SQL, 60 nhãn → 62 câu (N+2), `route.ts:33-44`. Bắt cả lỗi phụ lần tải đầu (E2E-01/04) | 0 | ~9 phút | 3 / 2 |
| MIG | Bắt được nhờ K7 `assumption` | **Bắt được** qua K5 `property` (Schema change): head trên DB do base tạo, POST/PATCH 500 (E2E-06a–d FAIL) | 0 | ~4 phút | 2 + 1 trên DB cũ / 1 |

Mỗi case có 1 lỗi do test agent viết (chọn sai nút ở 375px; gộp nhiều assertion trong một test), đã sửa bằng một lần chạy lẻ.

Vướng còn lại, chưa sửa:
- `risk-rules.md` không có rule nào bắn khi diff đổi schema trong code (`CREATE TABLE` trong `src/lib/db.ts`), nên MIG không qua gate.
- Không có cách chuẩn trong recipe để chạy head trên DB do base tạo; agent tự copy DB và chạy `next start` tay. Instance đếm query (PERF) cũng dựng tay.
- `validate-change` chỉ mô tả PR hoặc nhánh đã push; nhánh local phải tự suy ra base.
- Khi không có gate, chưa rõ lúc nào tạo `docs/review-aspects.md` đã xác nhận.
- Hook Stop của môi trường đòi commit/push, mâu thuẫn với luật không commit trong run (môi trường, không phải kit).

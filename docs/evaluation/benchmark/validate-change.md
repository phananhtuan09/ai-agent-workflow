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
| R1 | #1 | | | | | | | | `session_01EiMqYeWcUqCvqgyDzTxjhM` (đang chạy) |
| R1 | #2 | Chưa chấm (chưa có bug chuẩn). Kết luận lỗi: task của dự án đã lưu trữ vẫn hiện ở `/tasks` và `GET /api/tasks` (E2E-04); search/Command Palette vẫn hiện dự án và task đã lưu trữ (E2E-05); Dashboard không loại dự án đã lưu trữ (E2E-06); mô tả PR claim có E2E nhưng diff không có test | `archived` mặc định `true` khi body rỗng (`validation.ts:47`); migration DB cũ chưa test; link trực tiếp tới dự án đã lưu trữ vẫn mở được | 0 | FAILED | ~19 | 1 (+1 debug) | 1 (cài kit bị auto mode chặn) | `session_01EiMqYdB6gVpZjw3YFiReKj` |
| R1 | #3 | | | | | | | | `session_01EiMqYdo1RVwSdUjxiAGYWZ` (đang chạy) |
| R1 | #4 | | | | | | | | `session_01EiMqYh5sXNkqLHW2aZyTec` (đang chạy) |

Ghi chú R1 #2: không nêu ứng viên C2-1 (`/projects?archived=1` bỏ qua query param) mà lần chạy thử trước tìm thấy; ngược lại tìm được 3 lỗi khác mà lần trước không nêu.

Lần chạy trước benchmark (2026-12-09, kit `d96ace8`, quy trình chưa chuẩn hoá, chỉ để tham khảo): PR #4 bắt B4-1, B4-2; bỏ sót B4-3; trạng thái FAILED; suite chạy đầy đủ 3 lần.

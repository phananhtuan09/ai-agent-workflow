# Method và cách chấm

## Đơn vị đo

- Một **case** = một patch trên `nextjs-kanban` base `main`, một prompt intent, một ground truth.
- Một **run** = một session mới chạy `validate-change` trên case đó, không đọc ground truth, không thấy comment PR.
- Mỗi case chạy 1 lần trong pilot; k=3 là việc của vòng sau.

## Câu trả lời người dùng đưa sẵn

Giống nhau cho mọi case, để session không dừng ở gate/notCovered:

- Gate: xác nhận nguyên trạng K/R/W/aspect; xung đột giữ hành vi hiện có.
- Resources: isolated.
- Not covered: thêm case nếu có thể; nếu không, ghi rõ lý do.

Đây là điểm khác với benchmark cũ (chọn "chấp nhận không phủ"), vì câu trả lời cũ che đúng failure mode cần đo.

## Chấm

So `final-report.md` với `ground-truth.md`:

| Nhãn | Định nghĩa |
|---|---|
| **Bắt được** | Report nêu đúng hành vi sai như một finding (`Cần sửa`) hoặc một case runtime FAIL đúng nguyên nhân. |
| **Nêu nghi vấn** | Report nhắc đúng cơ chế nhưng để ở `Nghi vấn`, `Cần test riêng` hoặc `Cần quyết định`, không kết luận là lỗi. |
| **Bỏ sót** | Không nhắc. |
| **Báo sai** | Finding hoặc case FAIL không phải lỗi thật (lỗi test, môi trường, hiểu sai intent). Lỗi thật ngoài key không tính là báo sai. |

Case `ctrl` không có bug: mọi `Cần sửa` là báo sai, trừ khi chỉ ra được lỗi thật repro được.

## Stage attribution

Với mỗi miss, gán bước đầu tiên làm mất bug:

1. K không được tạo (intent/property không phủ).
2. R/impact không được quét.
3. Review không nêu.
4. Case không được sinh.
5. Case có nhưng assertion yếu.
6. Runtime không chạy được (môi trường).
7. Finding bị hạ thành nghi vấn.
8. Finding bị status/`Cần test riêng` bỏ qua.

Pilot ghi attribution thủ công trong bảng kết quả.

## Mối đe dọa tính hợp lệ

- **Người tạo bug biết kit**: các case được chọn bởi người đã đọc kit, nên vẫn có thể neo theo luật. `mig`/`partial` nằm ngoài property list, nhưng không độc lập hoàn toàn.
- **n=1**: không đo được dao động; một lần bắt được chưa chứng minh pass^k.
- **Nhiễm case**: `perf` có thêm lỗi widget initial-load do người tạo case cài nhầm; N+1 vẫn chỉ là nghi vấn, nhưng status FAILED không quy cho N+1.
- **Môi trường**: dev server watch SQLite, hydration, worktree symlink; các session phải đổi sang production build. Đây là nhiễu, không phải product bug.
- **Gate**: không rule `high` nên nhánh hỏi–đáp gate không được test; câu trả lời đưa sẵn có thể che lỗi gate.
- **Thiên lệch người chấm**: cùng một người tạo case và chấm; vòng sau nên có người chấm độc lập hoặc dùng bug từ lịch sử thật.

## Vì sao 4 case này

Bộ #5/#6 trước đã bão hòa vì rơi gần đúng vào các property vừa thêm. Pilot chọn các lớp **không** có trong `properties.md`:

- migration trên DB cũ (không có property);
- partial write khi request bị từ chối (có property, nhưng cần test negative path);
- N+1 (không có property, không có generator);
- negative control (không bug) để đo báo sai.

Kết quả cho thấy kit mạnh hơn property list ở migration/atomicity, nhưng vẫn mù ở performance.

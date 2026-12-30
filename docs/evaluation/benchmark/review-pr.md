# Benchmark: review-pr trước và sau khi thành skill duy nhất

Ngày đo: 2026-12-29 và 2026-12-30.
Model chạy và model chấm: Sonnet 5.6.

## Cách đo

- 8 PR thật đã merge hoặc đã được review, dựng lại ở đúng thời điểm trước khi reviewer hoặc QC báo lỗi.
- Đáp án là lỗi mà người review, QC hoặc commit sửa sau đó đã xác nhận.
- Agent chạy trong sandbox, không thấy GitHub, log cũ hay đáp án.
- Báo cáo được chấm mù theo từng lỗi; một lỗi chỉ tính khi đúng nguyên nhân và hậu quả.
- Luật chỉ được viết từ 6 PR phát triển; hai PR để dành (H1, H2) chỉ chạy ở vòng cuối.

## Kết quả

| Bộ | Chỉ số | Bản cũ | Bản cuối |
| --- | --- | --- | --- |
| Hai PR lớn dùng để sửa luật | Lỗi đã biết bắt được | 2/17 | 6/17 |
| Hai PR lớn dùng để sửa luật | Riêng mức vừa và cao | 0/8 | 5/8 |
| Hai PR để dành | Lỗi đã biết bắt được | 3/18 | 4/18 |
| Hai PR để dành | Lỗi thật ngoài đáp án | 4 | 5 |
| Hai PR để dành | Báo sai | 0 | 0 |
| Hai PR để dành | Chi phí quy đổi theo giá API | 3,57 USD | 4,67 USD |

## Các cách đã thử và bỏ

- Chia mỗi khu vực cho một subagent: 3/5 lỗi ở một PR lớn nhưng chi phí hơn gấp đôi.
- Tự gọi `code-review` bên trong `review-pr`: 5/17 lỗi ở hai PR lớn, chủ yếu tìm trùng, chi phí cao nhất.
- Một agent không có subagent: rẻ nhất nhưng chỉ bắt 1/5 lỗi ở một PR lớn.

## Giới hạn

- Mỗi bản chạy mỗi PR một lần, nên số liệu chỉ cho thấy xu hướng.
- Mức hơn trên PR để dành nhỏ (một lỗi, là lỗi nặng); skill vẫn bỏ sót phần lớn lỗi đã biết ở PR lớn.
- Bản cuối chưa chạy lại trên 4 PR nhỏ hơn của bộ phát triển.
- Bước chạy case do người dùng chọn chưa được đo.

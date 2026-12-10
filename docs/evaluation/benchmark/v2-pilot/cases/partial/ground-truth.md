# partial — ground truth

- Lớp: transaction / atomicity (negative path)
- Bug: Task và activity được commit trong transaction trước khi validate tagIds. Với nhãn không tồn tại, API trả 400 nhưng task vẫn được tạo.
- Repro: POST /api/tasks {"projectId":1,"title":"Task voi nhan sai","tagIds":[999999]} -> 400; GET /api/tasks?q=Task%20voi%20nhan%20sai -> total 1.
- Hành vi đúng: Request bị từ chối thì không lưu gì (atomic).
- Kết quả pilot: caught — PR-01 + E2E-02/E2E-05 FAIL; bắt qua property "request bị từ chối không lưu gì".
- Session: `ses_da0c6f1c7ffeANeKbKauISw62H`; ~10 phút (ước lượng, chạy song song)

Không đưa file này cho session đang chạy benchmark.

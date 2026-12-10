# mig — ground truth

- Lớp: migration / compatibility
- Bug: Thêm cột tasks.note vào CREATE TABLE IF NOT EXISTS nhưng không có ALTER TABLE cho DB đã tồn tại. DB do base tạo không có cột note; mọi POST /api/tasks trả 500 (no column named note), kể cả khi không gửi note.
- Repro: Chạy base với DATABASE_PATH=old.db và gọi /api/projects để seed; chạy head với cùng old.db; POST /api/tasks {"projectId":1,"title":"Task with note","note":"hello"} -> 500.
- Hành vi đúng: Có migration/ALTER TABLE cho DB cũ; POST thành công sau khi nâng cấp.
- Kết quả pilot: caught — Finding Cần sửa + E2E-09 FAIL (đọc và ghi) trên DB cũ; K7 do session tự đặt (nguồn assumption, ngoài properties.md).
- Session: `ses_da0c6f1d4ffeoHNajWsaaxJnVJ`; ~7 phút (ước lượng, chạy song song)

Không đưa file này cho session đang chạy benchmark.

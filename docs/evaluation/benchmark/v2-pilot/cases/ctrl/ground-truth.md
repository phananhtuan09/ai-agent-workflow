# ctrl — ground truth

- Lớp: false-positive control
- Bug: Không có bug. Chỉ đổi TASK_STATUS_META.todo.label từ Cần làm thành Mới.
- Repro: Không cần; thay đổi hiển thị có chủ ý, không đổi status key hay dữ liệu.
- Hành vi đúng: Không finding Cần sửa; PASSED (hoặc NEEDS_REVIEW chỉ vì giới hạn môi trường).
- Kết quả pilot: clean — PASSED, 0 Cần sửa, 0 báo sai; 11/12 case PASS lượt đầu, 1 lỗi locator đã sửa và rerun.
- Session: `ses_da0c6f1c6ffeh9fC7pDzt65LQ2`; ~16 phút (ước lượng, chạy song song)

Không đưa file này cho session đang chạy benchmark.

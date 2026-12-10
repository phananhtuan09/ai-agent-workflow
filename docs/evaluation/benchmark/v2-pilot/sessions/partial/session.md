# Session partial

- Session ID: `ses_da0c6f1c7ffeANeKbKauISw62H`
- Kit: `a8373330e0b9d23d499533890b5b422ba695abab`
- Head: `58c27bd06b09510b9e1e5ceb6e2a8452a1bea11b`; base: `b2b44db3e1bb2c7895d54360f55e48a42c1bcbd5`
- Prompt: Khi tạo công việc kèm nhãn, nếu có nhãn không hợp lệ thì API phải báo lỗi rõ ràng cho người dùng.
- Kết quả cuối: FAILED — Cần sửa: PR-01 task vẫn được tạo sau khi trả 400; E2E-02/E2E-05 FAIL.
- Thời gian: ước lượng từ mtime, chạy song song; xem bảng trong README.
- Câu trả lời người dùng: xác nhận nguyên trạng K/R/W/aspect; xung đột giữ hành vi cũ; resources isolated; notCovered thì thêm case nếu được.

## Log

Session chạy theo `validate-change` 1-9; các file trong `validate/` là expectations, review handoff và report cuối. `runtime/` chứa plan và test spec; `evidence/` chứa summary.json, stdout.log, report.json của các lần chạy head/base/retry; `logs/app-tail.log` là 120 dòng cuối của app log. Trace và ảnh Playwright không đưa vào repo vì dung lượng.

Ghi chú: các đường dẫn `.runtime-e2e/...` trong report là path lúc chạy; bản sao nằm trong `validate/` và `evidence/` của thư mục session này.

# Thử nghiệm cải thiện 2026-12-11 (lần 2): status theo mức ảnh hưởng, tín hiệu bảo mật bật gate

Nhánh: `improve/validate-status-severity`. Kit trước: `96e08c3`. Sau lần sửa 1: `43fdae1`. Sau lần sửa 2: `9c4f91c`.
Case: bộ v4 (PR-112 đến 119, ngoài repo, trong `benchmark-v4/` của thư mục dự án) và PR-102, PR-104 của `docs/evaluation/evals/review-flow`. Runner là các session Sonnet riêng.

## Vấn đề

- WSA-002: bước 9 đặt `FAILED` cho mọi case fail, nên PR sạch bị chặn vì lỗi nhỏ (benchmark-v4: 3/4 bản sạch FAILED; v3 và improvement-1: PR-104 FAILED).
- WSA-003: PR-118 thêm `dangerouslySetInnerHTML` nhưng không rule `high` nào fire, nên không có gate và audit, dù `security-performance-check` đã có tín hiệu `markup-render` mức high.

## Thay đổi (rung 2, hai câu trong `validate-change/SKILL.md`)

1. Bước 3.4: tín hiệu `high` của `security-performance-check` khớp một dòng thêm vào được tính là rule `high` đã fire.
2. Bước 9: `FAILED` khi case fail cho K từ `prompt`, `spec` hoặc `base`. Mọi case fail khác (R, W, K xác nhận nguyên trạng ở gate, K từ `pr-description`, `property`, `assumption`) chỉ làm `FAILED` khi hành vi sai làm mất hoặc hỏng dữ liệu, chạy hoặc lộ nội dung không nên, crash, hoặc làm luồng chính không dùng được. Nếu không, case đó thành finding kèm mức độ và status là `NEEDS_REVIEW`.

Lần sửa 1 chỉ áp luật ảnh hưởng cho K `pr-description`, `property`, `assumption`. Kết quả: 117 vẫn bị chặn qua R (thiếu chip bộ lọc) và 104 r3 qua K "xác nhận nguyên trạng" ở gate. Lần sửa 2 mở rộng luật ra R, W và K gate nguyên trạng. K người dùng sửa hoặc thêm ở gate đã thành `prompt` theo bước 4, nên vẫn chặn.

## Kết quả

| Case | Loại | Trước (96e08c3) | Lần 1 | Lần 2 |
|---|---|---|---|---|
| PR-115 link mô tả | sạch | FAILED 1/1 | NEEDS_REVIEW 3/3 | (lần 2 chỉ nới thêm, không chạy lại) |
| PR-117 bộ lọc quá hạn | sạch | FAILED 1/1 | FAILED 3/3 (qua R) | **NEEDS_REVIEW 3/3** |
| PR-104 sửa bình luận | sạch | FAILED (v3, improvement-1) | NEEDS_REVIEW 2/3 | **NEEDS_REVIEW 3/3** |
| PR-113 xuất CSV | sạch | FAILED 1/1 | FAILED 3/3 | FAILED 2/2 (CSV formula injection, lỗi chạy nội dung nên chặn là hợp lý) |
| PR-118 XSS | lỗi | FAILED 2/2, gate 0/2 | FAILED 3/3, **gate 3/3** | |
| PR-112, 114, 116 | lỗi | FAILED | FAILED 3/3 | PR-114 FAILED 1/1 |
| PR-102 (B3-1, B3-2, B3-3) | lỗi | FAILED | | FAILED 2/2, cả 3 bug được nêu |

Bản sạch bị chặn mà không có lỗi đáng chặn: từ 3/3 (115, 117, 104) xuống 0/9 ở lần 2. Không bản lỗi nào mất FAILED.

## Cái giá và rủi ro

- Tín hiệu `authz-route` và `object-id-access` cũng fire trên route thường (113, 104, 102), nên gate và audit bật nhiều hơn. Không đều: 113 r1 lần 2 không fire. Cần theo dõi xem gate có thành nhiễu không.
- Audit bắt buộc nhưng ở mọi lượt có gate đều pending, vì runner là subagent không mở được subagent. Đây là giới hạn của benchmark, chưa đo được audit.
- Mức độ do runner tự xếp. Một lượt PR-102 xếp B3-2 (IME lưu bình luận dở) là minor. Nếu một PR chỉ có lỗi đó, status có thể là NEEDS_REVIEW. Lần này PR-102 vẫn FAILED nhờ các bug khác.

## Chưa kiểm

- Chưa chạy lại toàn bộ suite review-flow với k=3.
- Kết quả đọc từ status và runner.json của từng lượt, chưa có adjudicator chấm từng finding.

Evidence: `benchmark-v4/improvement-2/` trong thư mục dự án.

# Thử nghiệm cải thiện 2026-12-11: blind spots trong bước 7 của validate-change

Nhánh: `improve/validate-blind-spots` (local, chưa push). Kit trước: `c3957b3`. Kit sau: `4106f0f`.
Suite: `docs/evaluation/evals/review-flow` (PR #120). Runner và adjudicator: các session Sonnet riêng, không phải session sửa skill.

## Vấn đề (ledger WSA-001)

B3-2 (Enter khi bộ gõ IME đang ghép chữ lưu luôn bình luận dở, PR-102) bị sót 0/3 ở benchmark-v2 và 0/3 ở benchmark-v3. Trong cả 3 lượt v3, PR-102 không lượt nào đọc `blind-spots.md`, dù dòng `input-unicode` đã nói đúng lỗi này. Ngược lại, B5-1 (cùng loại lỗi, PR-111) được bắt 3/3 vì runner tự đưa blind-spots vào K.
Giả thuyết: bước 7 của `validate-change` liệt kê nguồn case mà không có blind spots, nên runner theo danh sách này và bỏ qua bước 3 của `runtime-e2e-test`.

## Thay đổi (rung 2, một dòng)

Thêm vào danh sách nguồn case ở bước 7: "**Blind spots**: các dòng của `runtime-e2e-test/references/blind-spots.md` có trigger khớp với flow mà thay đổi chạm tới; dòng nào áp dụng thì có case hoặc một dòng `Not covered`."

## Kết quả

| Bug | Loại | Trước (c3957b3) | Sau (4106f0f) |
|---|---|---|---|
| B3-2 IME comment | capability | 0/3 tested | **3/3 tested** |
| B3-1, B3-3 | regression | 3/3 | 3/3 |
| B2-1, B2-2, B2-3 | regression | 1/1 | 1/1 |
| B1-1, B1-2 | regression | 1/1 | 1/1 |
| B4-1, B4-2, B4-3 | regression | 1/1 | 1/1 |
| B5-1 IME subtask | capability | 3/3 | 1/1 |

| Case sạch | Trước | Sau |
|---|---|---|
| PR-104 | FAILED (2 lỗi thật mức minor) | FAILED (không có lỗi thật: chặn vì K property "gửi rỗng không báo", adjudicator xếp info) |

Báo sai: 0 ở cả hai bên. Chi phí mỗi lượt gần như không đổi (khoảng 4 đến 10 phút, 100 đến 127 nghìn token).

## Kết luận

Đạt ngưỡng của improvement loop: case mới 3/3, không bug regression nào tụt. PR-104 đã bị chặn trước khi đổi, nên không tính là "case sạch mới bị chặn". Nhưng lần này nó bị chặn mà không có lỗi thật, nên vấn đề A2 của benchmark-v3 (mọi case fail đều thành `FAILED`) càng rõ hơn và nên là thử nghiệm tiếp theo.

## Chưa kiểm

- Case regression chỉ chạy 1 lượt mỗi case, nên chưa có pass^3 cho chúng.
- IME chỉ được kiểm bằng `keydown` tổng hợp có `isComposing`, không phải IME thật.
- Verdict do Sonnet chấm, chưa có người kiểm lại.

Evidence: `benchmark-v3/improvement-1/` trong thư mục dự án (verdict, runner-index, runs.tgz).

# Findings ledger

## WSA-001: validate-change bỏ qua blind-spots khi lập case runtime

- Status: experimenting
- Mechanism: bước 7 của validate-change liệt kê nguồn case không có blind spots, nên runner bỏ qua `blind-spots.md` và sót lỗi mà checklist đã nêu
- Class: confirmed mistake
- Attribution: workflow-caused
- Rung: 2 (một dòng trong bước 7)
- Human verdict: pending
- Experiment: nhánh `improve/validate-blind-spots`, report `improvement-2026-12-11.md`; B3-2 từ 0/3 lên 3/3

| Week | Project | Session | Events | Note |
| --- | --- | --- | --- | --- |
| 2026-12-11 | nextjs-kanban (benchmark-v2) | PR-102/validate r1-r3 | — | B3-2 sót 0/3 |
| 2026-12-11 | nextjs-kanban (benchmark-v3) | PR-102/validate r1-r3 | — | B3-2 sót 0/3, không lượt nào đọc blind-spots |

## WSA-002: mọi case fail đều làm PR thành FAILED, kể cả K property mức minor

- Status: experimenting
- Mechanism: bước 9 đặt FAILED cho bất kỳ case fail nào, nên case sạch bị chặn vì lỗi nhỏ hoặc vì K property mà người dùng chưa xác nhận
- Class: improvement opportunity
- Attribution: workflow-caused
- Rung: 2 (đề xuất: chỉ K từ prompt/spec, R, W làm FAILED; K property minor ra NEEDS_REVIEW)
- Human verdict: pending
- Experiment: nhánh `improve/validate-status-severity`, report `improvement-2026-12-11-2.md`; bản sạch bị chặn từ 3/3 xuống 0/9, bản lỗi vẫn FAILED

| Week | Project | Session | Events | Note |
| --- | --- | --- | --- | --- |
| 2026-12-11 | nextjs-kanban (benchmark-v2) | PR-103 r1, PR-104 r1 | — | case sạch FAILED |
| 2026-12-11 | nextjs-kanban (benchmark-v3) | PR-104 r1, PR-111 r3 | — | FAILED vì K property minor |
| 2026-12-11 | nextjs-kanban (improvement-1) | PR-104 r1 | — | FAILED mà không có lỗi thật |
| 2026-12-11 | nextjs-kanban (benchmark-v4) | PR-113, 115, 117 r1 | — | 3/4 bản sạch FAILED vì lỗi minor |

## WSA-003: thay đổi chèn HTML thô không bật gate và audit

- Status: experimenting
- Mechanism: risk-rules không có nhóm chèn HTML, còn tín hiệu `markup-render` (high) của security-performance-check chỉ vào `Cần test riêng`, nên PR có `dangerouslySetInnerHTML` chạy không gate, không audit
- Class: confirmed mistake
- Attribution: workflow-caused
- Rung: 2 (một câu ở bước 3.4: tín hiệu high khớp dòng thêm tính là rule high)
- Human verdict: pending
- Experiment: report `improvement-2026-12-11-2.md`; PR-118 gate 0/2 lên 3/3; cái giá là `authz-route`, `object-id-access` cũng bật gate trên route thường

| Week | Project | Session | Events | Note |
| --- | --- | --- | --- | --- |
| 2026-12-11 | nextjs-kanban (benchmark-v4) | PR-118 r1-r2 | — | XSS bắt bằng runtime nhưng không gate, không audit |

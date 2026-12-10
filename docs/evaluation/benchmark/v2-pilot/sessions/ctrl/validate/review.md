# Review handoff — 1c406e4

- Trạng thái: Có thể merge
- Phát hiện: Không có (không phát hiện lỗi cần sửa trong phạm vi đã review)

## Flows
- F1 `/projects/[id]` — risk thấp — cột Kanban + select đổi trạng thái trên card — K1, K4 — writes W1 khi đổi trạng thái
- F2 `/tasks` — risk thấp — bộ lọc trạng thái + badge + select từng dòng — K2, K11
- F3 `/tasks/[id]` — risk thấp — form chi tiết, select trạng thái — K3 — writes W1
- F4 modal tạo nhanh — risk thấp — select trạng thái — K5
- F5 `/` dashboard — risk thấp — legend/nhãn donut + activity feed — K6, K8
- F6 Command Palette — risk thấp — badge trạng thái task gần đây — K7

## Điểm đăng ký và vùng ảnh hưởng
- R1 `src/lib/seed.ts:433-475` — không ảnh hưởng: chuỗi nhãn viết cứng trong seed không có "Cần làm"; seed mới không sinh chuỗi cũ.
- R2 `src/app/api/tasks/[id]/route.ts:176`, `src/app/api/tasks/bulk/route.ts:57` — ghi nhãn vào `activities.summary`; lượt ghi mới dùng meta mới, bản ghi cũ giữ nguyên (K13).
- R3 `src/app/api/dashboard/route.ts:124-127` — API chỉ trả key `status`; label do client map, không ảnh hưởng.
- impact `TASK_STATUS_META` @ 13 file trong `src/` — không ảnh hưởng vì chỉ đọc `label`/class để render; không nơi nào so sánh hoặc lưu chuỗi label làm khóa.
- impact `TaskStatus`/DB check `src/types/index.ts:3`, `src/lib/db.ts:123` — không đổi, K12 pass trên head và base.

## Nghi vấn
- H1 `/_next` dev server — trang `/tasks/[id]` tải trực tiếp trong `next dev` báo `Invalid or unexpected token` từ `app/layout.js`, không hydrate; production build + `next start` chạy đúng. Nghi môi trường dev, không phải diff (diff chỉ đổi string literal). Chứng minh bằng: runtime (đã chạy production).
- H2 `activities.summary` — dữ liệu cũ trong DB có thể còn "Cần làm"; đã chốt K13 giữ lịch sử, không backfill.

## Preflight
- Chạy production (`next build` + `next start`) cho cả head và base vì dev server lỗi chunk (H1).

## Câu hỏi
- Không có.

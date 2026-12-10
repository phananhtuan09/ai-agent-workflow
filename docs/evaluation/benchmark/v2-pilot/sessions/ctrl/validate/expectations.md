# Expectations — validate-change (bench/ctrl)

Target: local checkout `bench/ctrl` (chưa push theo đề bài), head `1c406e4`, base `origin/main` = `b2b44db`.
Intent gốc: "Đổi nhãn trạng thái 'Cần làm' thành 'Mới' ở mọi nơi hiển thị."
Diff: `src/lib/constants.ts:21` — `label: 'Cần làm'` → `label: 'Mới'` (1 dòng).

## K list

| ID | Statement | Change | Source | Quote or reference | Confirmed |
| --- | --- | --- | --- | --- | --- |
| K1 | Cột "Cần làm" trên Kanban board đổi thành "Mới" (header cột và badge trên card) | added | prompt | "Đổi nhãn trạng thái 'Cần làm' thành 'Mới' ở mọi nơi hiển thị." | gate |
| K2 | Bộ lọc trạng thái ở trang danh sách công việc hiển thị lựa chọn "Mới" thay cho "Cần làm", chip lọc đang bật cũng hiển thị "Mới" | added | prompt | như trên ("mọi nơi hiển thị") | gate |
| K3 | Trang chi tiết công việc: select trạng thái hiển thị "Mới" | added | prompt | như trên | gate |
| K4 | Drawer chi tiết công việc mở từ Kanban: select trạng thái hiển thị "Mới" | added | prompt | như trên | gate |
| K5 | Modal tạo nhanh công việc: select trạng thái hiển thị "Mới" | added | prompt | như trên | gate |
| K6 | Dashboard: nhãn trạng thái trong biểu đồ phân bổ (legend và nhãn khi hover) hiển thị "Mới" | added | prompt | như trên | gate |
| K7 | Command Palette (Ctrl+K): badge trạng thái của task hiển thị "Mới" | added | prompt | như trên | gate |
| K8 | Khi đổi trạng thái một task sang todo, toast và bản ghi nhật ký hoạt động ghi "sang Mới" (W1), và bản ghi đọc lại sau reload vẫn là "Mới" | added | prompt + W1 | như trên; `src/app/api/tasks/[id]/route.ts:176` dùng `TASK_STATUS_META[...].label` | gate |
| K9 | Không còn bề mặt hiển thị nào của ứng dụng render chuỗi "Cần làm" | added | prompt | "mọi nơi hiển thị" | gate |
| K10 | Các nhãn trạng thái khác giữ nguyên: "Đang làm", "Đang review", "Hoàn thành" | unchanged | base | `src/lib/constants.ts:23-46` trên base | gate |
| K11 | Lọc theo trạng thái "Mới" vẫn trả đúng các task todo (giá trị lọc vẫn là `todo`) | unchanged | property | list with filters: filter change returns matching rows | gate |
| K12 | API và dữ liệu vẫn dùng khóa `todo` (không đổi schema/giá trị lưu) | unchanged | base | `src/types/index.ts:3`, `src/lib/db.ts:123` | gate |
| K13 | Nhật ký hoạt động đã ghi trước thay đổi (chuỗi lưu sẵn trong `activities.summary`) giữ nguyên nội dung lịch sử, không backfill | unchanged | assumption | Mặc định chọn giữ hành vi hiện có: lịch sử là bản ghi bất biến; DB mới seed không chứa chuỗi "Cần làm" (`src/lib/seed.ts:433-475`) | gate |

## Conflicts

Không có xung đột giữa các nguồn. K13 là điểm nguồn để mở, đã chốt theo hướng "giữ hành vi hiện có" (người dùng trả lời trước).

## Gate

- Rules fired: không có rule `high`/`gate` nào (diff 1 dòng, không chạm money/data/permissions/tests/config; `agent-intent-only` không bật vì có prompt; `intent-conflict` không bật).
- Người dùng đã xác nhận trước (2026-12-10): "xác nhận nguyên trạng các K, R, W, aspect bạn đề xuất. Nếu có xung đột nguồn, chọn phương án giữ hành vi hiện có." → `Confirmed: gate`.

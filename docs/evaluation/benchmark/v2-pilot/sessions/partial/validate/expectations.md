# Expectations — bench/partial (58c27bd)

- Intent gốc (prompt): "Khi tạo công việc kèm nhãn, nếu có nhãn không hợp lệ thì API phải báo lỗi rõ ràng cho người dùng."
- Change set: head `58c27bd06b09510b9e1e5ceb6e2a8452a1bea11b`, base `origin/main` = `b2b44db3e1bb2c7895d54360f55e48a42c1bcbd5`. Chưa có PR; head là checkout local (trùng `origin/bench/partial`).
- Không có xung đột nguồn (C: không có). Nguồn mạnh nhất là prompt; hành vi cũ của base chỉ dùng cho các K `unchanged`.

| ID | Statement | Change | Source | Quote or reference | Confirmed |
| --- | --- | --- | --- | --- | --- |
| K1 | `POST /api/tasks` với một `tagId` không tồn tại trả về lỗi (không phải 2xx), thông báo tiếng Việt nêu nhãn không tồn tại, và `fieldErrors.tagIds` cho client | added | prompt | "API phải báo lỗi rõ ràng cho người dùng" | source |
| K2 | Lần tạo bị từ chối vì nhãn không hợp lệ không lưu gì: không có task, không có `task_tags`, không có activity | added | property | `properties.md` — Forms and input: "a refused submit changes nothing stored" | gate |
| K3 | `POST /api/tasks` với toàn `tagId` hợp lệ vẫn tạo task 201 và gắn đủ các nhãn; đọc lại task thấy đúng các nhãn đó | unchanged | base | `origin/main:src/app/api/tasks/route.ts:210-221` | gate |
| K4 | `tagIds` trùng lặp vẫn được khử trùng lặp: mỗi nhãn chỉ gắn một lần | unchanged | base | `origin/main:src/app/api/tasks/route.ts:211` (`new Set`) | gate |
| K5 | `POST /api/tasks` không kèm `tagIds` (hoặc `[]`) vẫn tạo task 201 với `tags: []` (đường inline create trên Kanban) | unchanged | base | `origin/main:src/app/api/tasks/route.ts:210`; `src/components/kanban/KanbanBoardClient.tsx:247-252` | gate |
| K6 | Danh sách trộn nhãn hợp lệ và không hợp lệ bị từ chối toàn bộ: không nhãn hợp lệ nào được gắn, không lưu một phần | added | prompt | "nếu có nhãn không hợp lệ" (bất kỳ nhãn nào) | gate |

## Gate

- Gate không bắt buộc theo `risk-rules.md`: không rule `high`/`gate` nào bật, không conflict mở.
- Người dùng đã xác nhận trước nguyên trạng K1–K6, R1, W1 và các aspect, ngày 2026-12-10:
  > "Gate: xác nhận nguyên trạng các K, R, W, aspect bạn đề xuất. Nếu có xung đột nguồn, chọn phương án giữ hành vi hiện có."
- Các câu hỏi khác: người dùng yêu cầu "tự quyết theo hướng kiểm tra nhiều hơn".

## Ghi chú nguồn

- Không có PR description; commit message `feat(tasks): báo lỗi rõ khi nhãn không tồn tại` chỉ là claim của người implement, không phải intent authority.
- K2 và K6 là property của form/API: một submit bị từ chối không được để lại dữ liệu, và danh sách tham chiếu là all-or-nothing.

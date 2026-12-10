# Runtime plan (light) — ghi chú nội bộ cho task

- Head: `0ebbac6` (nhánh `bench/mig`, chưa push). Base: `b2b44db` (`origin/main`).
- Setup: `project-runtime.md` Status READY, Base instance READY; resources `isolated`; mỗi `--ref` một worktree + DB + port riêng.
- Cách chạy: Playwright 1.65.2 APIRequest (không UI — thay đổi chỉ ở API), `run_tests.py` với `--base-url` của từng instance.

## Cases

| ID | Kind | Covers | Path | Expected |
| --- | --- | --- | --- | --- |
| E2E-01 | new-behavior | K1, K3, W1; input-unicode, input-special | POST /api/tasks với `note` tiếng Việt + emoji + `<b>"&%`, rồi GET /api/tasks/:id | 201, `note` y nguyên; GET lại đúng |
| E2E-02 | new-behavior | K2, K3, W2 | Tạo task rồi PATCH `note` mới, GET lại | 200, `note` mới; GET đúng |
| E2E-03 | new-behavior | K4 (list) | GET /api/tasks?limit=50 | Mọi task có key `note` kiểu string |
| E2E-04 | new-behavior | K4 (search, project, dashboard) | Tạo task có dueDate hôm qua; GET /api/search?q=, /api/projects/:id, /api/dashboard | Task xuất hiện với `note`; mọi task trong dashboard có `note` |
| E2E-05 | invariant | K5 (base behavior) | POST /api/tasks không gửi `note` | 201, title/description/status/priority/projectId như base |
| E2E-06 | new-behavior | K6 (input-length), state-error | POST `note` 281 ký tự; POST 280; PATCH 281 | 400 + "Ghi chú tối đa 280 ký tự", không tạo task; 280 nhận đủ; PATCH 281 bị 400 |
| E2E-07 | new-behavior | K6 (trim) | POST `note` có khoảng trắng hai đầu | `note` đã trim |
| E2E-08 | new-behavior | R1 | POST /api/seed rồi GET /api/tasks?limit=50 | Mọi task seed lại có `note` string |
| E2E-09 | migration | K7 | Head chạy trên DB do base tạo (tasks không có cột `note`); GET list + POST task + GET detail | GET có `note`; POST 201 và `note` đúng |

## Base / can-fail

- Chạy E2E-01..08 trên base (`origin/main`) với `--timeout=15000`; case `new-behavior` phải FAIL vì base không có `note`. E2E-05 phải PASS trên cả hai (health probe).
- E2E-09 chạy riêng trên instance head trỏ `legacy.db` (copy DB base sau E2E-08), không dùng base làm oracle: đây là case nâng cấp dữ liệu, oracle là "head trên DB cũ phải chạy như head trên DB mới".

## Suites

- Project không có test suite (`package.json` chỉ có dev/build/start/lint/typecheck) → không có suite để chạy.

## Blind spots

- input-empty: `note` optional, bỏ trống → `''` (E2E-05); chuỗi toàn khoảng trắng đi qua cùng `.trim()` đã chứng minh ở E2E-07.
- input-numeric-bounds: không có trường số nào thay đổi.
- state-*, interrupt-*, viewport-*, keyboard: không có UI/flow trình duyệt nào thay đổi.
- invariant-requests: E2E-06 kiểm tra task bị từ chối không được tạo; mỗi case một mutation.

## Giới hạn

- Không có UI `note` (ngoài yêu cầu API-only).
- E2E-09 phụ thuộc một DB legacy tạo từ base; không phải kịch bản deploy thật nhưng cùng schema.

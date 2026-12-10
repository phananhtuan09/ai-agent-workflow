# Light runtime plan — đổi nhãn "Cần làm" → "Mới"

Head `1c406e4` (production build, port 3205), base `b2b44db` (worktree production build, port 54661).
Nguồn case: K1..K12, R1..R3, W1/W2, aspect Responsive.

| ID | Kind | Covers | Path | Expected |
| --- | --- | --- | --- | --- |
| E2E-01 | new-behavior | K1, K9 | `/projects/1` | Cột "Cột: Mới", không có "Cần làm" |
| E2E-02 | new-behavior | K2, K11 | `/tasks` lọc "Mới" | Option "Mới"; URL `status=todo`; dòng đầu là todo |
| E2E-03 | new-behavior | K3 | `/tasks/14` | Select trạng thái có "Mới" đầu tiên, không "Cần làm" |
| E2E-04 | new-behavior | K4, K9 | `/projects/1` mở drawer | Drawer không có "Cần làm", option đầu "Mới" |
| E2E-05 | new-behavior | K5 | `/` mở modal tạo task | Select trạng thái option đầu "Mới" |
| E2E-06 | new-behavior | K6, K9 | `/` dashboard | Legend có "Mới", không "Cần làm" |
| E2E-07 | new-behavior | K7 | Ctrl+K | Badge "Mới" trong palette, không "Cần làm" |
| E2E-08 | new-behavior | K8, W1 | `/tasks/1` đổi sang todo | Toast "sang Mới"; reload dashboard thấy activity "sang Mới" |
| E2E-09 | invariant | K10 | `/tasks` | Còn "Đang làm", "Đang review", "Hoàn thành" |
| E2E-10 | invariant | K12 | `GET /api/tasks?status=todo` | Mọi task trả về có `status=todo` |
| E2E-11 | new-behavior | W2 | `PATCH /api/tasks/bulk` | Activity mới nhất chứa `sang "Mới"` |
| E2E-12 | invariant | Responsive | `/projects/1` @375px | Không tràn ngang |

Suites của dự án: không có script test (`package.json` chỉ có dev/build/start/lint/typecheck) → không chạy.
Lệnh: `run_tests.py --base-url <instance> --cwd .../tests -- npx playwright test label.spec.ts`; base thêm `--timeout=15000`.
Giới hạn: E2E-11 gọi thẳng route bulk (UI bulk phức tạp, ngân sách hẹp); K13 không có case runtime.

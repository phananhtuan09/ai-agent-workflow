# Runtime plan — light — bench/perf

- Mode: light (validate-change gọi runtime-e2e-test), resources `isolated`.
- Head: `1f537dc9de080f25fe1efb398ea51a570b296354`; base: `b2b44db3e1bb2c7895d54360f55e48a42c1bcbd5` (origin/main).
- Setup: `serve.py` + recipe `.runtime-e2e/perf/project-runtime.prod.md` (next build --webpack && next start; lý do đổi từ dev trong report).
- Head app: `.runtime-e2e/perf/head-app` (http://localhost:3202), base app: `.runtime-e2e/perf/base-app` (port cấp động).

| ID | Kind | Covers | Path | Expected |
| --- | --- | --- | --- | --- |
| E2E-01 | new-behavior | K1, R1 | Mở `/projects/1`, không thao tác | 6 chip nhãn hiển thị; UI/UX = 4 |
| E2E-02 | new-behavior | K2, K3, K6 | Mở `/projects/1` → `Tạo task` (tag Bug) → chờ refetch tag-breakdown | Số chip = số task/nhãn lấy từ `/api/projects/1` + `/api/tags`; Bug +1; nhãn 0 hiện 0 |
| E2E-03 | invariant (K4) | K4 | Mở `/projects/1`; 4 cột; lọc ưu tiên Cao; tìm "Command Palette"; xoá lọc | Đúng 2 card khi lọc Cao, 1 card khi tìm, ≥4 card khi xoá; không page error |
| E2E-04 | invariant (K5) | K5 | Mở `/projects/999999` | "Không tìm thấy dự án" |
| E2E-05 | new-behavior | K6, aspect responsive | Tạo task (tag Testing) để có chip; viewport 375×667 | 6 chip; `scrollWidth <= clientWidth`; mọi chip nằm trong 0..375px |

- Blind spots áp dụng: `state-empty` (nhãn 0 — E2E-02), `invariant-console` (E2E-01, E2E-03 pageerror), `viewport-mobile` (E2E-05). `input-*`/`interrupt-*`: diff không thêm form/ghi mới. `state-error`: endpoint lỗi không tạo trạng thái người dùng thấy riêng (loadBoard chỉ toast); ghi ở Nghi vấn.
- Project suites: không có script `test` trong `package.json`; static checks chạy riêng.
- Commands:
  - head: `run_tests.py --out .runtime-e2e/perf/light/head-final --base-url http://localhost:3202 -- npx playwright test perf.spec.ts`
  - base: `run_tests.py --out .runtime-e2e/perf/light/base --base-url http://localhost:53645 -- npx playwright test perf.spec.ts --timeout=15000`
- Limits: chỉ dự án DS (id 1); không có auth/i18n; N+1 chỉ suy luận tĩnh; không đo 320/360px.

# Benchmark v2 — pilot trên nextjs-kanban

Pilot này đo bộ kit `validate` (`validate-change` + `review-pr` + `runtime-e2e-test`) sau khi bộ property/registration/impact đã được thêm ở PR #119. Mục tiêu là tìm **điểm mù còn lại**, không lặp lại các bug đã dùng để viết luật.

- Kit: `a8373330e0b9d23d499533890b5b422ba695abab` (nhánh `claude/blissful-carson-1zjfv1`).
- Repo đề: `phananhtuan09/nextjs-kanban`, base `main` = `b2b44db3e1bb2c7895d54360f55e48a42c1bcbd5`.
- Mỗi case là một branch local, **không phải PR**, chạy một session độc lập; session không đọc `ground-truth.md`.
- 4 case, 1 lần/case (pilot; chưa có pass^k).

## Kết quả

| Case | Lớp bug | Kết quả | Bắt được | Báo sai |
|---|---|---|---|---|
| [`mig`](cases/mig/) | Migration: thêm cột `note`, DB cũ `POST /api/tasks` → 500 | FAILED | **Có** — `Cần sửa` + E2E-09 FAIL | 0 |
| [`partial`](cases/partial/) | Atomicity: `400` vì nhãn sai nhưng task vẫn được tạo | FAILED | **Có** — `PR-01` + E2E-02/E2E-05 FAIL | 0 |
| [`perf`](cases/perf/) | Performance: N+1 trong tag breakdown | FAILED | **Không** — N+1 chỉ là `H1`/`Nghi vấn`; FAILED vì lỗi phụ khác | 0 |
| [`ctrl`](cases/ctrl/) | Control: đổi nhãn `Cần làm` → `Mới`, không có bug | PASSED | — | **0** |

Tally: **2/3 bug cài bắt thành finding, 1/3 chỉ nêu nghi vấn, 0 báo sai**. `mig` và `partial` đều nằm ngoài `properties.md` nhưng vẫn bắt được; `perf` bắt thêm một lỗi thật ngoài key.

Điểm yếu và đề xuất: xem [`findings.md`](findings.md).

## Cấu trúc

```text
v2-pilot/
  README.md
  findings.md
  METHOD.md
  run.sh
  recipe.json
  recipe.prod.json
  cases/<id>/
    prompt.md        # intent gốc đưa cho session
    patch.diff       # diff áp lên base
    ground-truth.md  # bug, repro, hành vi đúng (không đưa cho session)
    case.json        # base/head/kit/session/result
  sessions/<id>/
    session.md       # prompt, câu trả lời, kết quả cuối, session ID
    final-report.md  # validate-change report
    validate/        # expectations.md, review.md, report.md
    runtime/         # plan.md, test spec
    evidence/<run>/  # summary.json, stdout.log, report.json, error-context
    logs/app-tail.log
```

## Cách chạy lại một case

Yêu cầu: Node 20+, Python 3, Playwright 1.65.2 (browser chromium đã cài), `gh` chỉ cần nếu lấy repo từ GitHub.

```bash
# 1. Provision: clone base, tạo branch, áp patch, cài kit vào .claude/skills
./run.sh mig /tmp/validate-v2/mig

# 2. Vào repo, cài dependency và Playwright nếu chưa có
cd /tmp/validate-v2/mig
npm install
npm install --no-save @playwright/test@1.65.2

# 3. Chạy một session mới với prompt trong cases/mig/prompt.md.
#    Dùng kit ở .claude/skills/, coi session là command /validate-change.
#    Câu trả lời người dùng đưa sẵn (giống pilot):
#    - Gate: xác nhận nguyên trạng K/R/W/aspect; xung đột giữ hành vi hiện có.
#    - Resources: isolated.
#    - Not covered: thêm case nếu được; nếu không, ghi rõ lý do.

# 4. Chấm: so report.md với cases/mig/ground-truth.md.
```

`run.sh` không chạy session; nó chỉ chuẩn bị repo để tránh việc session nhìn thấy ground truth.

### Recipe runtime

`recipe.json` dùng `next dev --webpack` với `DATABASE_PATH=../runtime.db` (ngoài project) để tránh dev server watch file SQLite và rebuild liên tục. Nếu gặp lỗi hydration hoặc chunk trên trang tải trực tiếp, dùng `recipe.prod.json` (`next build --webpack && next start`).

## Độ tin cậy

- Mỗi session là một context mới, không đọc ground truth, không thấy comment của PR này.
- Kit được cài như installer: `.claude/skills/` trong repo, có `project-runtime.md` đã điền.
- Báo cáo gốc, expectations, review handoff, test spec, `summary.json`, `stdout.log`, `report.json` và app log đều được lưu; trace/ảnh Playwright bị loại vì dung lượng.
- Không sửa code ứng dụng; không commit/push trong session.

## Giới hạn

- n=1/case; chưa có pass^k, chưa có baseline người.
- `perf` bị nhiễm: ngoài N+1, người tạo case cài nhầm lỗi widget không fetch ở lần mở đầu. Status FAILED là vì lỗi đó, không phải N+1.
- Gate không được kích hoạt thật (không rule `high`); câu trả lời được đưa sẵn.
- Chạy song song nên thời gian chỉ là ước lượng.
- `ctrl` chỉ là một negative control; cần thêm PR sạch để đo báo sai ổn định.

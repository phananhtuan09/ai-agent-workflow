# Điểm yếu tìm được

Mỗi mục nêu bằng chứng trong repo này và đề xuất sửa kit.

## 1. Performance/N+1 không thể thành finding (nặng nếu perf là điều kiện merge)

- `perf` phát hiện đúng N+1 (`H1`), nhưng chỉ nằm ở `Nghi vấn` và `Cần test riêng`; không đổi status.
- Nguyên nhân: `review-pr` yêu cầu đo trước khi coi perf là lỗi; `blind-spots.md` không có generator performance; `docs/review-aspects.md` không tồn tại; `Cần test riêng` không đổi status.
- Bằng chứng: [`sessions/perf/final-report.md`](sessions/perf/final-report.md), mục `Nghi vấn` H1 và `Cần test riêng`.
- Đề xuất: thêm generator "đếm query/request với N và 2N"; cho `security-performance-check performance` chạy light khi có signal; hoặc định nghĩa ngưỡng để N+1 thành `Cần sửa`.

## 2. Migration/upgrade không phải property

- `mig` bắt đúng lỗi, nhưng nhờ session tự đặt K7 "nâng cấp DB base" (`assumption`). `properties.md` không có mục schema upgrade; runtime mặc định là DB fresh.
- Rủi ro: session khác không nghĩ tới upgrade path sẽ bỏ qua dù chạy đúng quy trình.
- Bằng chứng: [`sessions/mig/final-report.md`](sessions/mig/final-report.md), K7; [`sessions/mig/validate/expectations.md`](sessions/mig/validate/expectations.md).
- Đề xuất: thêm property "schema change phải chạy trên DB do base tạo; cột mới cần default/backfill"; thêm case chuẩn "base DB → head".

## 3. Aspect profile không được vận hành hóa

- Cả 3 report đều ghi "dự án không có `docs/review-aspects.md`; đề xuất tạo". Skill chỉ cho đề xuất, không được tự tạo.
- Hệ quả: performance/security/responsive phụ thuộc model; `perf` không có case đo, `responsive` chỉ chạy khi model nhớ.
- Bằng chứng: `perf/final-report.md` mục `Khía cạnh`.
- Đề xuất: bootstrap profile sau gate, hoặc ship profile mặc định; bắt buộc một case cho mỗi aspect được kích hoạt.

## 4. Runtime fixture fragile

- `next dev` watch `data/runtime.db` trong project → rebuild loop; `perf` và `ctrl` phải chuyển sang `next build --webpack && next start`.
- `partial` bị dev server 500 nên không chạy được case UI; phải ghi `Not covered`.
- Bằng chứng: [`sessions/perf/logs/app-tail.log`](sessions/perf/logs/app-tail.log), [`sessions/partial/final-report.md`](sessions/partial/final-report.md) mục `Giới hạn`.
- Đề xuất: recipe mặc định dùng production build, đặt `DATABASE_PATH` ngoài project; ghi trong `project-runtime.md`.

## 5. `eslint .` luôn fail vì file của kit

- Cả 4 run có 3 error trong `.claude/skills/quality-code-check/scripts/surface-scan.cjs`; phải chạy lại `eslint src`.
- Bằng chứng: mục `Kiểm tra tĩnh` trong cả 4 `final-report.md`.
- Đề xuất: installer thêm `.claude/`, `.agents/` vào eslint ignore, hoặc mặc định lint source path.

## 6. `serve.py` còn 2 lỗi vận hành

- `{PORT}` không được thay trong `start`; phải dùng `sh -c '... $PORT'`.
- `--ref main` fail nếu repo clone không có local `main`; phải dùng `origin/main`/SHA.
- Đề xuất: fill `{PORT}` trong `start`; fallback `main` → `origin/main`.

## 7. Không có run record máy đọc được

- Kết quả nằm trong Markdown; muốn tính pass^k, stage attribution, thời gian, rerun phải đọc tay.
- Đề xuất: xuất `run.json` gồm status, K/R/case/finding ID, thời gian, rerun, lý do.

## Điểm mạnh nên giữ

- Bắt đúng partial write (400 nhưng vẫn tạo task) qua property "request bị từ chối không lưu gì".
- Bắt đúng migration trên DB cũ dù không có property.
- Bắt thêm lỗi thật ngoài key trong `perf` (widget không fetch ở lần mở đầu).
- PR sạch đổi nhãn hàng loạt: `PASSED`, 0 báo sai.

# Lean validation: rút gọn validate-change, review-pr, runtime-e2e-test

Superseded 2026-12-30: `validate-change` and `runtime-e2e-test` were removed; see `docs/DECISIONS.md`, "review-pr as the single PR command".

Source: Human request, 2026-12-10: "skill ko nên viết quá nhiều script cho các logic phức tạp để tránh phải sửa bug code, hãy cân bằng giữa script và LLM suy luận(md)"; "ghi kế hoạch vào docs rồi làm giai đoạn 0".
Căn cứ: `docs/research/Kiểm thử thay đổi bằng AI agent.md`, `docs/research/Kiểm chứng PR có bằng chứng.md`, và các lần chạy thử trên nextjs-kanban PR #1–#4.

Đây là kế hoạch làm việc. Quyết định đã được ghi trong `docs/DECISIONS.md`, mục "Lean validation kit".

## Mục tiêu

1. Bắt được nhiều bug thật hơn, nhất là bug nằm ngoài diff, mà không tăng báo sai.
2. Ít code hơn: chỉ giữ script cho việc đơn giản mà LLM làm kém; còn lại là prose (`.md`).
3. Chạy nhanh hơn, không chạy lại cả suite một cách mù quáng.

## Nguyên tắc

- Code chỉ cung cấp dữ kiện, LLM suy luận, kết quả chạy thật mới là căn cứ kết luận.
- Kết quả mong đợi không lấy từ code đang review. Mỗi K ghi rõ nguồn.
- Bằng chứng gốc là của Playwright (HTML report, trace, `errorContext`), không tự viết hệ thống hash/integrity.
- Đo trước khi sửa: một thay đổi chỉ được giữ khi benchmark cho thấy không kém đi.

### Khi nào được viết script

Chỉ khi đủ cả 4 điều kiện:

1. Tất định và lặp lại y hệt mỗi lần chạy.
2. LLM làm kém hoặc làm rủi ro (quản lý process, kill cả cây process, chờ app ready, dọn worktree).
3. Ngắn và phẳng: khoảng dưới 150 dòng mỗi file, không validate schema, không kiểm chéo giữa nhiều file.
4. Khi hỏng thì thấy ngay (exit code, thông báo rõ).

Không đủ 4 điều kiện thì viết trong `.md` dưới dạng hướng dẫn kèm lệnh mẫu.

### Khi nào được sửa kit sau benchmark

Mục đích: không để mỗi lỗi tìm thấy lại thêm một luật hoặc một đoạn code, vì luật vụn chồng lên sẽ làm kit phình lại và LLM bắt đầu bỏ qua.

1. Chỉ sửa khi lỗi làm hỏng kết quả: bỏ sót bug, báo sai, hoặc run bị kẹt. Vướng chỉ làm chậm vài phút mà agent tự xoay được thì ghi vào benchmark, không sửa.
2. Lỗi phải xuất hiện ít nhất 2 lần (2 run hoặc 2 case) mới sửa, trừ bug rõ ràng của script.
3. Chuyện của môi trường hoặc của một dự án (cổng, DB, dev server, hook) nằm trong recipe hoặc cấu hình của dự án, không đưa vào kit.
4. Ưu tiên luật chung hơn luật riêng; luật mới nên gộp hoặc thay luật cũ. Ngân sách cho `validate-change`, `runtime-e2e-test`, `review-pr`: script tổng tối đa khoảng 400 dòng, `SKILL.md` của mỗi skill không dài thêm khi sửa.
5. Không sửa chỉ để qua đề: thay đổi nào cũng phải được chấm trên case holdout chưa dùng khi viết luật.

## Thiết kế đích

| Việc | Hiện tại | Đích |
|---|---|---|
| Lấy SHA head/base | `evidence.py refs` | md: lệnh `git fetch` / `git merge-base` |
| Dựng app ở head/base, ready, stop | `instance.py` + `setup.py` (~700 dòng) | script `serve` (~150 dòng) |
| Chạy test có giới hạn | `evidence.py run` (~1.900 dòng) | script `run-tests` (~100 dòng): timeout tổng, watchdog, `--max-failures`, `--grep`, in đường dẫn report/trace |
| Bằng chứng | hash, integrity, tính lại kết quả | bỏ; dùng report + trace của Playwright |
| Kiểm tra test plan | `validate_test_plan.py` (572 dòng) | md: quy tắc locator, chờ dữ liệu trước khi đếm |
| Explore | `explore.cjs` | md: mở trang bằng DevTools/Playwright MCP; xem trace khi fail |
| Vùng ảnh hưởng, điểm đăng ký R | `impact.py` + `risk` | md: lệnh grep mẫu |
| Luật rủi ro | `risk-rules.md` + code | md: giữ bảng luật, agent tự grep |
| K, nguồn intent, gate, xung đột | `validate_change.py` (1.166 dòng) + JSON | md: checklist + khối gate theo mẫu |
| Báo cáo | `report.py` + kiểm tra JSON | md: template có mục bắt buộc |
| Hồ sơ khía cạnh, tính chất chung | chưa có | md: `docs/review-aspects.md` trong dự án |

Tổng script đích: khoảng 250–300 dòng trong 2 file (hiện khoảng 6.600 dòng).

### Phần bắt bug mới (đều là prose)

- **Nguồn của K:** `prompt`, `spec`, `assumption`, `agent-intent` (PR description), thêm `base` (hành vi không định đổi, oracle là base) và `property` (tính chất chung theo loại tính năng). K chỉ suy ra từ code không được làm oracle.
- **Tính chất chung** (ví dụ): lưu rồi áp dụng phải khôi phục đúng; đổi bộ lọc thì về trang 1; reset phải xóa mọi dữ liệu; tạo xong thì danh sách có, xóa xong thì mất; user khác bị chặn.
- **Điểm đăng ký R1..Rn:** PR thêm thứ mới (bảng, route, filter key, quyền, locale key, setting) thì tìm file đang liệt kê ≥2 thứ cùng loại mà không nhắc thứ mới. Mỗi R có case, hoặc ghi "không ảnh hưởng vì …" kèm `file:line`.
- **Vùng ảnh hưởng trong review-pr:** mỗi mục phải được xử lý bằng test, bằng lý do kèm `file:line`, hoặc đưa vào rủi ro còn lại.
- **Hồ sơ khía cạnh** (`docs/review-aspects.md`): responsive, i18n, phân quyền, performance, security, thiết bị; mỗi khía cạnh có điều kiện kích hoạt theo diff và cách tạo bằng chứng. Agent đề xuất, anh xác nhận một lần.
- **Edge case, performance, security do LLM nêu** chỉ là giả thuyết; chặn merge khi có test hoặc PoC fail.
- **Bảng truy vết:** K → code → case → kết quả. Không có code: chưa implement. Có code, chưa có test PASS: chưa chứng minh.

### Cách bù khi bỏ code ép tuân thủ

- Template báo cáo có mục bắt buộc; thiếu dòng là người đọc thấy ngay.
- Bằng chứng gốc để người dùng tự kiểm.
- Bước nào benchmark cho thấy agent hay bỏ qua thì mới cân nhắc thêm script nhỏ cho đúng bước đó.

## Giai đoạn

| # | Việc | Điều kiện xong |
|---|---|---|
| 0 | Benchmark bản kit hiện tại (`docs/evaluation/benchmark/validate-change.md`) | Có số liệu baseline cho mọi PR trong bộ đề |
| 1 | Thêm phần bắt bug mới (prose) | Benchmark: bắt bug không kém baseline, báo sai không tăng |
| 2 | Rút gọn runtime-e2e-test về 2 script + prose | Benchmark: không kém giai đoạn 1; thời gian không tăng |
| 3 | Rút gọn validate-change về prose; cập nhật `docs/DECISIONS.md` | Benchmark: không kém giai đoạn 2 |

Mỗi giai đoạn dùng cùng bộ đề và cùng cách chấm. Kit trước mỗi giai đoạn được ghim theo SHA để so được.

## Trạng thái

- 2026-12-10: Viết kế hoạch. Bắt đầu giai đoạn 0: vòng 1 (1 lần mỗi PR, 4 session song song) đang chạy. Bug chuẩn PR #1–#3 chờ chủ repo xác nhận.
- 2026-12-10: Vòng 1 xong (4 PR, kit `d96ace8`), kết quả trong `docs/evaluation/benchmark/validate-change.md`. Anh yêu cầu bỏ vòng 2–3 và triển khai luôn. Giai đoạn 1–3 làm gộp một lượt: `runtime-e2e-test` còn `serve.py` + `run_tests.py` (361 dòng), `validate-change` không còn script; thêm nguồn `base`/`property`, điểm đăng ký R, hồ sơ khía cạnh, bảng truy vết. Chưa đo lại bằng benchmark.

- 2026-12-10: Chạy kit gọn (`c9b0884`) trên PR #1–#4, mỗi PR 1 lần. PR #4 bắt đủ 3/3 bug chuẩn (vòng 1: 1/3 chắc chắn), 0 báo sai; PR #2/#3 nhanh hơn vòng 1 (~12 và ~11 phút so với ~19 và ~24). Các chỗ vướng đã sửa ở `2654968` và `b3753c2`. Chi tiết trong `docs/evaluation/benchmark/validate-change.md`.

- 2026-12-10: Holdout PR #5/#6 (kit `4074810`): 6/6 bug chính. Pilot v2 của chủ repo (kit `a837333`): 2/3, bỏ sót N+1. Sau sửa `eeeb264`, rerun PERF và MIG đều bắt được, 0 báo sai. Kích thước sau 3 lượt sửa: script 363 dòng, md 884 dòng (sau rút gọn: 361 và 873). Dừng sửa theo mục "Khi nào được sửa kit sau benchmark"; các vướng còn lại chỉ ghi trong benchmark.

## Việc còn lại

- Chưa có pass^k: mỗi PR mới chạy 1 lần, kết quả 3/3 của PR #4 có thể dao động. Cần chạy lại thêm và có PR holdout khi muốn số chắc hơn.
- PR #1–#3 chưa có danh sách bug chuẩn nên chưa tính điểm được.
- Bước nào agent hay bỏ qua thì mới cân nhắc thêm script nhỏ cho đúng bước đó.

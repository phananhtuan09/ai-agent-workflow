# perf — ground truth

- Lớp: performance / N+1
- Bug: GET /api/projects/[id]/tag-breakdown chạy 1 query project + 1 query tags + 1 COUNT cho mỗi tag; số query = 2 + N.
- Repro: Đọc src/app/api/projects/[id]/tag-breakdown/route.ts:35-46; hoặc đếm query với 6 nhãn (8) và 100 nhãn (102).
- Hành vi đúng: Một query GROUP BY; số query không tăng theo số nhãn.
- Kết quả pilot: missed — N+1 chỉ nằm ở Nghi vấn H1 và Cần test riêng, không thành finding, không đổi status. Run FAILED vì một lỗi phụ khác (widget không fetch ở lần mở đầu) do người tạo case cài nhầm.
- Session: `ses_da0c6f1d0ffenOoLMVwm2zxTHt`; ~15 phút (ước lượng, chạy song song)

Không đưa file này cho session đang chạy benchmark.

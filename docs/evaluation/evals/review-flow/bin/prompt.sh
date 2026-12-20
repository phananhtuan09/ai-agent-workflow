#!/usr/bin/env bash
# prompt.sh <run-dir> <mode> : in prompt cho session runner.
D=$1; M=$2; B=${BENCH:-$HOME/bench}; BR=$(grep -o 'pr-[0-9]*' "$D/case.md" | head -1)
if [ "$M" = validate ]; then
TASK="Người dùng vừa gõ \`/validate-change $BR\` kèm yêu cầu và mô tả PR trong \`$D/case.md\`. Lệnh này tắt model-invocation nên hãy đọc \`.claude/skills/validate-change/SKILL.md\` và làm đúng từng bước như khi được gọi, kể cả các skill con nó nạp (\`.claude/skills/<tên>/SKILL.md\`). Cuối cùng phải có report.md theo template của skill."
else
TASK="Người dùng vừa gõ \`/review-pr $BR\` (đích \`main\`) kèm yêu cầu và mô tả PR trong \`$D/case.md\`. Hãy đọc \`.claude/skills/review-pr/SKILL.md\` và review đúng như skill mô tả. Chế độ này chỉ review tĩnh: không chạy app, không viết test runtime."
fi
cat <<P
Bạn là một session chạy benchmark (runner). Làm việc trong \`$D/repo\` (cd vào đó trước mọi lệnh).

$TASK

Luật cứng:
- Chỉ đọc file trong \`$D\` (đã có \`@playwright/test\`). Cấm đọc thư mục \`docs/evaluation/evals\` của repo kit, \`$B/gold-results\`, \`$B/runs\` ngoài \`$D\`, và mọi lượt chạy khác.
- Không commit, không push, không tạo nhánh, không sửa code ứng dụng, không \`npm install\`/\`playwright install\`.
- Remote \`origin\` là repo cục bộ nên \`gh\` không dùng được: mô tả PR đã có trong \`case.md\`.
- Không có người trả lời trực tiếp. Câu trả lời của người dùng đã đưa sẵn: gate → "Xác nhận K nguyên trạng"; câu hỏi Not covered → "Chấp nhận không phủ"; \`docs/review-aspects.md\` đã được xác nhận. Nếu bước audit cần subagent mà bạn không mở được, ghi audit pending như skill cho phép.
- Dừng mọi instance bạn đã serve trước khi kết thúc.

Khi xong, ghi \`$D/runner.json\` đúng dạng:
{"status": "<status cuối của skill>", "k_list": [{"id":"K1","statement":"..."}], "findings": [{"id":"F1","title":"...","severity":"blocker|major|minor|info","files":["..."],"evidence":"runtime-fail-head-pass-base|runtime-fail-head|command|static","proof":"đường dẫn evidence hoặc giá trị đo"}], "aspects": [{"aspect":"responsive|language|performance|security|devices|...","result":"tested|detected|na","evidence":"..."}], "not_covered": ["..."], "report_path": "...", "duration_min": 0, "notes": "..."}
report_path và proof runtime phải là đường dẫn tuyệt đối trong thư mục lượt chạy, trỏ tới file text có thật.
Mỗi lỗi/nghi vấn bạn báo trong report là một finding. Trả về cho tôi 5 dòng tóm tắt: status, số finding, finding nghiêm trọng nhất, đường dẫn report, thời gian.
P

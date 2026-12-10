# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: perf.spec.ts >> E2E-01 thống kê nhãn hiện ngay khi mở trang dự án lần đầu
- Location: perf.spec.ts:7:1

# Error details

```
Error: expect(locator).toHaveCount(expected) failed

Locator:  locator('div[class*="mt-3 flex flex-wrap items-center gap-1.5"]').locator(':scope > span')
Expected: 6
Received: 0
Timeout:  8000ms

Call log:
  - Expect "toHaveCount" locator('div[class*="mt-3 flex flex-wrap items-center gap-1.5"]').locator(':scope > span') with timeout 8000ms
  - waiting for locator('div[class*="mt-3 flex flex-wrap items-center gap-1.5"]').locator(':scope > span')
    20 × locator resolved to 0 elements
       - unexpected value "0"

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - generic [ref=e2]:
    - complementary [ref=e3]:
      - generic [ref=e9]:
        - paragraph [ref=e10]: PulseBoard
        - paragraph [ref=e11]: FE Review Workspace
      - navigation [ref=e13]:
        - link "Tổng quan" [ref=e14] [cursor=pointer]:
          - /url: /
        - link "Dự án" [ref=e20] [cursor=pointer]:
          - /url: /projects
        - link "Công việc" [ref=e23] [cursor=pointer]:
          - /url: /tasks
        - link "Cài đặt & FE Map" [ref=e27] [cursor=pointer]:
          - /url: /settings
      - generic [ref=e32]:
        - generic [ref=e33]: SQLite Local DB
        - paragraph [ref=e38]: Next.js 16 • Route Handlers • better-sqlite3
    - generic [ref=e39]:
      - banner [ref=e40]:
        - button "Tìm dự án, công việc... Ctrl K" [ref=e42]:
          - generic [ref=e43]: Tìm dự án, công việc...
          - generic [ref=e48]: Ctrl K
        - generic [ref=e49]:
          - button "Chuyển giao diện Sáng/Tối" [ref=e50]
          - button "Tạo task" [ref=e53]
      - main [ref=e57]:
        - generic [ref=e58]:
          - generic [ref=e59]:
            - generic [ref=e60]:
              - link "Tất cả dự án" [ref=e61] [cursor=pointer]:
                - /url: /projects
              - generic [ref=e64]:
                - link "Xem dạng bảng" [ref=e65] [cursor=pointer]:
                  - /url: /tasks?projectId=1
                - button "Tạo task" [ref=e70]
            - generic [ref=e73]:
              - generic [ref=e74]:
                - generic [ref=e75]:
                  - generic [ref=e76]: DS
                  - heading "Design System v2" [level=1] [ref=e77]
                  - generic [ref=e78]: Đang chạy
                - paragraph [ref=e80]: Chuẩn hóa component library, design tokens, dark mode và keyboard accessibility theo chuẩn WAI-ARIA.
              - generic [ref=e82]:
                - generic [ref=e83]: Tiến độ hoàn thành
                - generic [ref=e84]: 17% (1/6)
            - generic [ref=e87]:
              - generic [ref=e88]:
                - button "Tất cả ưu tiên" [ref=e89]
                - button "Khẩn cấp" [ref=e90]
                - button "Cao" [ref=e91]
                - button "Trung bình" [ref=e92]
                - button "Thấp" [ref=e93]
              - textbox "Lọc nhanh trên bảng..." [ref=e95]
          - generic [ref=e96]:
            - generic [ref=e97]:
              - generic [ref=e98]:
                - heading "Cần làm" [level=2] [ref=e101]
                - generic [ref=e102]: "3"
              - generic [ref=e103]:
                - generic [ref=e104] [cursor=pointer]:
                  - generic [ref=e105]:
                    - generic [ref=e106]: DS-4
                    - generic [ref=e107]: Thấp
                  - heading "Chuẩn hóa Badge, Button & Skeleton loading states" [level=3] [ref=e109]
                  - generic [ref=e110]: UI/UX
                  - generic [ref=e113]:
                    - generic [ref=e114]: 17/12/2026
                    - generic "Minh Tuấn" [ref=e118]: MT
                  - combobox "Đổi trạng thái cho Chuẩn hóa Badge, Button & Skeleton loading states" [ref=e120]:
                    - 'option "Cột: Cần làm" [selected]'
                    - 'option "Cột: Đang làm"'
                    - 'option "Cột: Đang review"'
                    - 'option "Cột: Hoàn thành"'
                - generic [ref=e121] [cursor=pointer]:
                  - generic [ref=e122]:
                    - generic [ref=e123]: DS-15
                    - generic [ref=e124]: Trung bình
                  - heading "e2e-1796894655098-bug-task" [level=3] [ref=e126]
                  - generic [ref=e127]: Bug
                  - combobox "Đổi trạng thái cho e2e-1796894655098-bug-task" [ref=e132]:
                    - 'option "Cột: Cần làm" [selected]'
                    - 'option "Cột: Đang làm"'
                    - 'option "Cột: Đang review"'
                    - 'option "Cột: Hoàn thành"'
                - generic [ref=e133] [cursor=pointer]:
                  - generic [ref=e134]:
                    - generic [ref=e135]: DS-16
                    - generic [ref=e136]: Trung bình
                  - heading "e2e-1796894655871-responsive" [level=3] [ref=e138]
                  - generic [ref=e139]: Testing
                  - combobox "Đổi trạng thái cho e2e-1796894655871-responsive" [ref=e144]:
                    - 'option "Cột: Cần làm" [selected]'
                    - 'option "Cột: Đang làm"'
                    - 'option "Cột: Đang review"'
                    - 'option "Cột: Hoàn thành"'
              - button "Thêm thẻ nhanh" [ref=e146]
            - generic [ref=e148]:
              - generic [ref=e149]:
                - heading "Đang làm" [level=2] [ref=e152]
                - generic [ref=e153]: "1"
              - generic [ref=e155] [cursor=pointer]:
                - generic [ref=e156]:
                  - generic [ref=e157]: DS-3
                  - generic [ref=e158]: Trung bình
                - heading "Bổ sung Command Palette (Ctrl + K) tìm kiếm nhanh" [level=3] [ref=e160]
                - generic [ref=e161]:
                  - generic [ref=e162]: API
                  - generic [ref=e164]: UI/UX
                - generic [ref=e166]:
                  - generic [ref=e167]:
                    - generic [ref=e168]: 13/12/2026
                    - generic [ref=e171]: 2/3
                  - generic "Lan Anh" [ref=e175]: LA
                - combobox "Đổi trạng thái cho Bổ sung Command Palette (Ctrl + K) tìm kiếm nhanh" [ref=e177]:
                  - 'option "Cột: Cần làm"'
                  - 'option "Cột: Đang làm" [selected]'
                  - 'option "Cột: Đang review"'
                  - 'option "Cột: Hoàn thành"'
              - button "Thêm thẻ nhanh" [ref=e179]
            - generic [ref=e181]:
              - generic [ref=e182]:
                - heading "Đang review" [level=2] [ref=e185]
                - generic [ref=e186]: "1"
              - generic [ref=e188] [cursor=pointer]:
                - generic [ref=e189]:
                  - generic [ref=e190]: DS-2
                  - generic [ref=e191]: Cao
                - heading "Xây dựng Modal & Drawer hỗ trợ Focus Trap và Escape" [level=3] [ref=e193]
                - generic [ref=e194]:
                  - generic [ref=e195]: Accessibility
                  - generic [ref=e197]: UI/UX
                - generic [ref=e199]:
                  - generic [ref=e200]:
                    - generic [ref=e201]: 11/12/2026
                    - generic [ref=e204]: 2/3
                    - generic [ref=e208]: "2"
                  - generic "Lan Anh" [ref=e211]: LA
                - combobox "Đổi trạng thái cho Xây dựng Modal & Drawer hỗ trợ Focus Trap và Escape" [ref=e213]:
                  - 'option "Cột: Cần làm"'
                  - 'option "Cột: Đang làm"'
                  - 'option "Cột: Đang review" [selected]'
                  - 'option "Cột: Hoàn thành"'
              - button "Thêm thẻ nhanh" [ref=e215]
            - generic [ref=e217]:
              - generic [ref=e218]:
                - heading "Hoàn thành" [level=2] [ref=e221]
                - generic [ref=e222]: "1"
              - generic [ref=e224] [cursor=pointer]:
                - generic [ref=e225]:
                  - generic [ref=e226]: DS-1
                  - generic [ref=e227]: Cao
                - heading "Thiết kế Token màu & Dark Mode không FOUC" [level=3] [ref=e229]
                - generic [ref=e230]:
                  - generic [ref=e231]: Accessibility
                  - generic [ref=e233]: UI/UX
                - generic [ref=e235]:
                  - generic [ref=e236]:
                    - generic [ref=e237]: 07/12/2026
                    - generic [ref=e240]: 2/2
                    - generic [ref=e244]: "1"
                  - generic "Minh Tuấn" [ref=e247]: MT
                - combobox "Đổi trạng thái cho Thiết kế Token màu & Dark Mode không FOUC" [ref=e249]:
                  - 'option "Cột: Cần làm"'
                  - 'option "Cột: Đang làm"'
                  - 'option "Cột: Đang review"'
                  - 'option "Cột: Hoàn thành" [selected]'
              - button "Thêm thẻ nhanh" [ref=e251]
  - alert [ref=e253]
```

# Test source

```ts
  1   | import { expect, test, type Locator, type Page } from '@playwright/test';
  2   | 
  3   | // Validate bench/perf: thống kê số công việc theo từng nhãn ở /projects/[id].
  4   | // Head 1f537dc, base b2b44db (origin/main). Light mode, chạy trên cả head và base.
  5   | //
  6   | // covers K1, R1
  7   | test('E2E-01 thống kê nhãn hiện ngay khi mở trang dự án lần đầu', async ({
  8   |   page,
  9   | }) => {
  10  |   const pageErrors: string[] = [];
  11  |   page.on('pageerror', (error) => pageErrors.push(error.message));
  12  | 
  13  |   await page.goto('/projects/1');
  14  |   await expect(
  15  |     page.getByRole('heading', { name: 'Design System v2' })
  16  |   ).toBeVisible();
  17  | 
  18  |   // Vùng chip mới: div ngay dưới banner tiến độ, mỗi chip là một span trực tiếp.
  19  |   const stats = statsBlock(page);
> 20  |   await expect(stats.locator(':scope > span')).toHaveCount(6);
      |                                                ^ Error: expect(locator).toHaveCount(expected) failed
  21  | 
  22  |   const uiux = stats.locator(':scope > span').filter({ hasText: 'UI/UX' });
  23  |   await expect(uiux).toHaveCount(1);
  24  |   await expect(uiux.locator('span.text-slate-400')).toHaveText('4');
  25  | 
  26  |   expect(pageErrors).toEqual([]);
  27  | });
  28  | 
  29  | // covers K2, K3, K6
  30  | test('E2E-02 số theo nhãn đúng và tăng sau khi tạo task có nhãn', async ({
  31  |   page,
  32  | }) => {
  33  |   const before = await expectedBreakdown(page);
  34  | 
  35  |   await page.goto('/projects/1');
  36  |   await expect(
  37  |     page.getByRole('heading', { name: 'Design System v2' })
  38  |   ).toBeVisible();
  39  | 
  40  |   const title = `e2e-${Date.now()}-bug-task`;
  41  |   const breakdownResponse = page.waitForResponse(
  42  |     (response) =>
  43  |       response.url().includes('/tag-breakdown') && response.status() === 200
  44  |   );
  45  |   await createTaskWithTag(page, title, 'Bug');
  46  |   await breakdownResponse;
  47  | 
  48  |   const stats = statsBlock(page);
  49  |   await expect(stats.locator(':scope > span')).toHaveCount(6);
  50  |   const displayed = await readChips(stats);
  51  | 
  52  |   // K2: mọi con số bằng đúng số task của dự án mang nhãn đó.
  53  |   const after = await expectedBreakdown(page);
  54  |   expect(displayed).toEqual(toMap(after));
  55  | 
  56  |   // K3: nhãn vừa gắn tăng đúng 1, các nhãn khác không đổi.
  57  |   const bugBefore = before.find((tag) => tag.name === 'Bug')?.count ?? 0;
  58  |   const bugAfter = after.find((tag) => tag.name === 'Bug')?.count ?? 0;
  59  |   expect(bugAfter).toBe(bugBefore + 1);
  60  |   expect(displayed.Bug).toBe(bugAfter);
  61  |   expect(displayed['UI/UX']).toBe(
  62  |     before.find((tag) => tag.name === 'UI/UX')?.count
  63  |   );
  64  | 
  65  |   // K6: nhãn không có task trong dự án vẫn hiện với số 0.
  66  |   const zeroTags = after.filter((tag) => tag.count === 0);
  67  |   expect(zeroTags.length).toBeGreaterThan(0);
  68  |   for (const tag of zeroTags) {
  69  |     expect(displayed[tag.name]).toBe(0);
  70  |   }
  71  | 
  72  |   await test.info().attach('displayed-vs-expected', {
  73  |     body: JSON.stringify({ displayed, after }, null, 2),
  74  |     contentType: 'application/json',
  75  |   });
  76  | });
  77  | 
  78  | // covers K4
  79  | test('E2E-03 hồi quy: bảng dự án, 4 cột, lọc ưu tiên và tìm nhanh vẫn chạy', async ({
  80  |   page,
  81  | }) => {
  82  |   const pageErrors: string[] = [];
  83  |   page.on('pageerror', (error) => pageErrors.push(error.message));
  84  | 
  85  |   await page.goto('/projects/1');
  86  |   await expect(
  87  |     page.getByRole('heading', { name: 'Design System v2' })
  88  |   ).toBeVisible();
  89  |   await expect(page.getByText('DS', { exact: true })).toBeVisible();
  90  | 
  91  |   for (const label of ['Cần làm', 'Đang làm', 'Đang review', 'Hoàn thành']) {
  92  |     await expect(page.getByRole('heading', { name: label })).toBeVisible();
  93  |   }
  94  | 
  95  |   const cards = page.locator('[draggable="true"]');
  96  |   await expect(cards.first()).toBeVisible();
  97  |   expect(await cards.count()).toBeGreaterThanOrEqual(4);
  98  | 
  99  |   // Thẻ vẫn hiển thị nhãn như base.
  100 |   await expect(page.getByText('Accessibility', { exact: true }).first()).toBeVisible();
  101 | 
  102 |   // Lọc ưu tiên Cao: đúng 2 task seed có priority high trong dự án DS.
  103 |   await page.getByRole('button', { name: 'Cao', exact: true }).click();
  104 |   await expect(cards).toHaveCount(2);
  105 | 
  106 |   await page.getByRole('button', { name: 'Tất cả ưu tiên' }).click();
  107 |   expect(await cards.count()).toBeGreaterThanOrEqual(4);
  108 | 
  109 |   // Tìm nhanh theo tiêu đề.
  110 |   await page.getByPlaceholder('Lọc nhanh trên bảng...').fill('Command Palette');
  111 |   await expect(cards).toHaveCount(1);
  112 |   await expect(
  113 |     page.getByText('Bổ sung Command Palette (Ctrl + K) tìm kiếm nhanh')
  114 |   ).toBeVisible();
  115 | 
  116 |   await page.getByPlaceholder('Lọc nhanh trên bảng...').fill('');
  117 |   expect(await cards.count()).toBeGreaterThanOrEqual(4);
  118 | 
  119 |   // invariant-console: không có page error.
  120 |   expect(pageErrors).toEqual([]);
```
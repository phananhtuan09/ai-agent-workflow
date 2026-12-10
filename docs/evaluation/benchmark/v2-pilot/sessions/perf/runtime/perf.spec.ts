import { expect, test, type Locator, type Page } from '@playwright/test';

// Validate bench/perf: thống kê số công việc theo từng nhãn ở /projects/[id].
// Head 1f537dc, base b2b44db (origin/main). Light mode, chạy trên cả head và base.
//
// covers K1, R1
test('E2E-01 thống kê nhãn hiện ngay khi mở trang dự án lần đầu', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/projects/1');
  await expect(
    page.getByRole('heading', { name: 'Design System v2' })
  ).toBeVisible();

  // Vùng chip mới: div ngay dưới banner tiến độ, mỗi chip là một span trực tiếp.
  const stats = statsBlock(page);
  await expect(stats.locator(':scope > span')).toHaveCount(6);

  const uiux = stats.locator(':scope > span').filter({ hasText: 'UI/UX' });
  await expect(uiux).toHaveCount(1);
  await expect(uiux.locator('span.text-slate-400')).toHaveText('4');

  expect(pageErrors).toEqual([]);
});

// covers K2, K3, K6
test('E2E-02 số theo nhãn đúng và tăng sau khi tạo task có nhãn', async ({
  page,
}) => {
  const before = await expectedBreakdown(page);

  await page.goto('/projects/1');
  await expect(
    page.getByRole('heading', { name: 'Design System v2' })
  ).toBeVisible();

  const title = `e2e-${Date.now()}-bug-task`;
  const breakdownResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/tag-breakdown') && response.status() === 200
  );
  await createTaskWithTag(page, title, 'Bug');
  await breakdownResponse;

  const stats = statsBlock(page);
  await expect(stats.locator(':scope > span')).toHaveCount(6);
  const displayed = await readChips(stats);

  // K2: mọi con số bằng đúng số task của dự án mang nhãn đó.
  const after = await expectedBreakdown(page);
  expect(displayed).toEqual(toMap(after));

  // K3: nhãn vừa gắn tăng đúng 1, các nhãn khác không đổi.
  const bugBefore = before.find((tag) => tag.name === 'Bug')?.count ?? 0;
  const bugAfter = after.find((tag) => tag.name === 'Bug')?.count ?? 0;
  expect(bugAfter).toBe(bugBefore + 1);
  expect(displayed.Bug).toBe(bugAfter);
  expect(displayed['UI/UX']).toBe(
    before.find((tag) => tag.name === 'UI/UX')?.count
  );

  // K6: nhãn không có task trong dự án vẫn hiện với số 0.
  const zeroTags = after.filter((tag) => tag.count === 0);
  expect(zeroTags.length).toBeGreaterThan(0);
  for (const tag of zeroTags) {
    expect(displayed[tag.name]).toBe(0);
  }

  await test.info().attach('displayed-vs-expected', {
    body: JSON.stringify({ displayed, after }, null, 2),
    contentType: 'application/json',
  });
});

// covers K4
test('E2E-03 hồi quy: bảng dự án, 4 cột, lọc ưu tiên và tìm nhanh vẫn chạy', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/projects/1');
  await expect(
    page.getByRole('heading', { name: 'Design System v2' })
  ).toBeVisible();
  await expect(page.getByText('DS', { exact: true })).toBeVisible();

  for (const label of ['Cần làm', 'Đang làm', 'Đang review', 'Hoàn thành']) {
    await expect(page.getByRole('heading', { name: label })).toBeVisible();
  }

  const cards = page.locator('[draggable="true"]');
  await expect(cards.first()).toBeVisible();
  expect(await cards.count()).toBeGreaterThanOrEqual(4);

  // Thẻ vẫn hiển thị nhãn như base.
  await expect(page.getByText('Accessibility', { exact: true }).first()).toBeVisible();

  // Lọc ưu tiên Cao: đúng 2 task seed có priority high trong dự án DS.
  await page.getByRole('button', { name: 'Cao', exact: true }).click();
  await expect(cards).toHaveCount(2);

  await page.getByRole('button', { name: 'Tất cả ưu tiên' }).click();
  expect(await cards.count()).toBeGreaterThanOrEqual(4);

  // Tìm nhanh theo tiêu đề.
  await page.getByPlaceholder('Lọc nhanh trên bảng...').fill('Command Palette');
  await expect(cards).toHaveCount(1);
  await expect(
    page.getByText('Bổ sung Command Palette (Ctrl + K) tìm kiếm nhanh')
  ).toBeVisible();

  await page.getByPlaceholder('Lọc nhanh trên bảng...').fill('');
  expect(await cards.count()).toBeGreaterThanOrEqual(4);

  // invariant-console: không có page error.
  expect(pageErrors).toEqual([]);
});

// covers K5
test('E2E-04 hồi quy: dự án không tồn tại vẫn báo không tìm thấy', async ({
  page,
}) => {
  await page.goto('/projects/999999');
  await expect(page.getByText('Không tìm thấy dự án')).toBeVisible();
});

// covers K6 + aspect responsive (viewport 375)
test('E2E-05 vùng nhãn không tràn ngang ở mobile 375px', async ({ page }) => {
  await page.goto('/projects/1');
  await expect(
    page.getByRole('heading', { name: 'Design System v2' })
  ).toBeVisible();

  // Chỉ hiện sau một lần loadBoard (data-changed), đúng như hành vi hiện tại.
  const breakdownResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/tag-breakdown') && response.status() === 200
  );
  await createTaskWithTag(page, `e2e-${Date.now()}-responsive`, 'Testing');
  await breakdownResponse;

  await page.setViewportSize({ width: 375, height: 667 });
  const stats = statsBlock(page);
  await expect(stats.locator(':scope > span')).toHaveCount(6);

  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth
  );
  expect(overflow).toBe(false);

  const boxes = await stats.locator(':scope > span').evaluateAll((elements) =>
    elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left, right: rect.right, width: rect.width };
    })
  );
  for (const box of boxes) {
    expect(box.width).toBeGreaterThan(0);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(375);
  }
});

function statsBlock(page: Page) {
  // Không có test id; class của khối chip là duy nhất trong toàn bộ src.
  return page.locator(
    'div[class*="mt-3 flex flex-wrap items-center gap-1.5"]'
  );
}

async function createTaskWithTag(page: Page, title: string, tagName: string) {
  await page
    .getByRole('main')
    .getByRole('button', { name: 'Tạo task' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Tạo công việc mới' });
  await expect(dialog).toBeVisible();

  await dialog
    .getByPlaceholder('VD: Hoàn thiện Skeleton cho bảng dữ liệu')
    .fill(title);
  await dialog.getByRole('button', { name: tagName, exact: true }).click();
  await dialog.getByRole('button', { name: 'Tạo công việc', exact: true }).click();
  await expect(dialog).toBeHidden();
}

async function expectedBreakdown(page: Page) {
  const projectResponse = await page.request.get('/api/projects/1');
  expect(projectResponse.status()).toBe(200);
  const project = (await projectResponse.json()) as {
    tasks: Array<{ tags: Array<{ id: number; name: string }> }>;
  };
  const tagsResponse = await page.request.get('/api/tags');
  expect(tagsResponse.status()).toBe(200);
  const tags = (await tagsResponse.json()) as Array<{
    id: number;
    name: string;
  }>;

  const counts = new Map<number, number>();
  for (const task of project.tasks) {
    for (const tag of task.tags) {
      counts.set(tag.id, (counts.get(tag.id) ?? 0) + 1);
    }
  }

  return tags
    .map((tag) => ({ name: tag.name, count: counts.get(tag.id) ?? 0 }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function readChips(stats: Locator) {
  const rows = await stats.locator(':scope > span').evaluateAll((elements) =>
    elements.map((element) => element.textContent?.trim() ?? '')
  );
  const result: Record<string, number> = {};
  for (const row of rows) {
    const match = row.match(/^(.*?)\s*(\d+)$/);
    expect(match, `chip text không đúng dạng "<tên> <số>": ${row}`).not.toBeNull();
    result[match![1]] = Number(match![2]);
  }
  return result;
}

function toMap(tags: Array<{ name: string; count: number }>) {
  return Object.fromEntries(tags.map((tag) => [tag.name, tag.count]));
}

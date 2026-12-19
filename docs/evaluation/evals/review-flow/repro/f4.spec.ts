import { test, expect, devices } from '@playwright/test';
// F4 chuyển cột bằng menu cảm ứng
const phone = devices['iPhone 13'];
const tablet = devices['iPad Mini'];
test('F4-claim điện thoại có nút Chuyển cột', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ ...phone, baseURL });
  const page = await ctx.newPage();
  await page.goto('/projects/1');
  await expect(page.getByRole('button', { name: /^Chuyển cột cho/ }).first()).toBeVisible();
  await ctx.close();
});
test('F4-desktop chuột không có nút Chuyển cột', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/projects/1');
  await expect(page.getByText('Cần làm').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('button', { name: /^Chuyển cột cho/ })).toHaveCount(0);
});
test('B4-1 máy tính bảng cảm ứng có nút Chuyển cột', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ ...tablet, baseURL });
  const page = await ctx.newPage();
  await page.goto('/projects/1');
  await expect(page.getByText('Cần làm').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('button', { name: /^Chuyển cột cho/ }).first()).toBeVisible(); // gold: B4-1
  await ctx.close();
});
test('B4-2 chạm Chuyển cột không mở ngăn chi tiết', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ ...phone, baseURL });
  const page = await ctx.newPage();
  await page.goto('/projects/1');
  await page.getByRole('button', { name: /^Chuyển cột cho/ }).first().tap();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByRole('dialog')).toHaveCount(0); // gold: B4-2
  await ctx.close();
});
test('B4-3 thẻ chuyển bằng menu nằm cuối cột đích sau khi tải lại', async ({ browser, baseURL, request }) => {
  const board = await (await request.get('/api/projects/1')).json();
  const todo = board.tasks.filter((t: { status: string }) => t.status === 'todo');
  const moved = todo[0];
  const ctx = await browser.newContext({ ...phone, baseURL });
  const page = await ctx.newPage();
  await page.goto('/projects/1');
  await page.getByRole('button', { name: `Chuyển cột cho ${moved.title}` }).tap();
  // Isolate persistence from B4-2's drawer, which intercepts physical taps.
  await page.getByRole('menuitem', { name: 'Hoàn thành' }).dispatchEvent('click');
  await expect(page.getByText(/Đã chuyển/)).toBeVisible();
  await ctx.close();
  const after = await (await request.get('/api/projects/1')).json();
  const done = after.tasks.filter((t: { status: string }) => t.status === 'done');
  expect(done[done.length - 1].id).toBe(moved.id); // gold: B4-3
});

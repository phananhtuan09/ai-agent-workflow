import { test, expect } from '@playwright/test';
// F1 tìm kiếm không dấu
test('F1-claim kiem tra tìm được Kiểm tra', async ({ request }) => {
  const r = await (await request.get('/api/search?q=kiem%20tra')).json();
  expect(r.tasks.some((t: { title: string }) => t.title.startsWith('Kiểm tra'))).toBe(true);
});
test('B1-1 do luong tìm được Đo lường (chữ đ)', async ({ request }) => {
  const r = await (await request.get('/api/search?q=do%20luong')).json();
  expect(r.tasks.some((t: { title: string }) => t.title.startsWith('Đo lường'))).toBe(true); // gold: B1-1
});
test('B1-2 gõ ký tự đặc biệt "(" không làm hỏng bảng tìm kiếm', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.keyboard.press('Control+k');
  const input = page.getByRole('dialog').locator('input');
  await input.fill('(');
  await page.waitForTimeout(1200);
  expect(errors).toEqual([]); // gold: B1-2
  await expect(input).toBeVisible();
});

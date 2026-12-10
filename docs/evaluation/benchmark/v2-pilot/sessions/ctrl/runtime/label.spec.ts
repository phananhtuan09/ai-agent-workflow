import { test, expect, type Page } from '@playwright/test';

const OLD = 'Cần làm';
const NEW = 'Mới';

async function bodyHas(page: Page, text: string) {
  return (await page.locator('body').innerText()).includes(text);
}

test('E2E-01 board shows Mới column, no Cần làm (K1, K9)', async ({ page }) => {
  await page.goto('/projects/1');
  await page.getByText('Design System v2').first().waitFor();
  const body = await page.locator('body').innerText();
  expect(body).not.toContain(OLD);
  expect(body).toContain(`Cột: ${NEW}`);
});

test('E2E-02 tasks filter offers Mới and filters todo (K2, K11)', async ({ page }) => {
  await page.goto('/tasks');
  await page.getByText(/Tìm thấy \d+ công việc/).waitFor();
  const filter = page.getByLabel('Lọc trạng thái');
  await expect(filter.locator('option')).toHaveText(['Tất cả trạng thái', NEW, 'Đang làm', 'Đang review', 'Hoàn thành']);
  expect(await bodyHas(page, OLD)).toBe(false);
  await filter.selectOption({ label: NEW });
  await expect(page).toHaveURL(/status=todo/);
  await expect(page.getByLabel('Lọc trạng thái')).toHaveValue('todo');
  const rows = page.locator('table tbody tr');
  await expect(rows.first()).toBeVisible();
  const firstStatus = await rows.first().getByLabel(/^Trạng thái /).inputValue();
  expect(firstStatus).toBe('todo');
});

test('E2E-03 task detail select shows Mới (K3)', async ({ page }) => {
  await page.goto('/tasks/14');
  await page.getByRole('heading', { name: 'Thông tin chi tiết' }).waitFor();
  const form = page.locator('form').first();
  const status = form.locator('select').nth(2);
  await expect(status.locator('option')).toHaveText([NEW, 'Đang làm', 'Đang review', 'Hoàn thành']);
  expect(await bodyHas(page, OLD)).toBe(false);
});

test('E2E-04 drawer select shows Mới (K4, K9)', async ({ page }) => {
  await page.goto('/projects/1');
  await page.getByText('Chuẩn hóa Badge, Button & Skeleton loading states').first().click();
  const drawer = page.getByRole('dialog');
  await drawer.waitFor();
  await expect(drawer.getByText(OLD)).toHaveCount(0);
  await expect(drawer.locator('select').first().locator('option').first()).toHaveText(NEW);
});

test('E2E-05 quick create select shows Mới (K5)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Tạo task' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  const status = dialog.locator('select').nth(2);
  await expect(status.locator('option').first()).toHaveText(NEW);
  await expect(dialog.getByText(OLD)).toHaveCount(0);
});

test('E2E-06 dashboard chart labels Mới (K6, K9)', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Phân bổ theo trạng thái').waitFor();
  const body = await page.locator('body').innerText();
  expect(body).toContain(NEW);
  expect(body).not.toContain(OLD);
});

test('E2E-07 command palette badges show Mới (K7)', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Tổng quan Workspace').waitFor();
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  await page.waitForTimeout(1200);
  await expect(dialog.getByText(NEW).first()).toBeVisible();
  await expect(dialog.getByText(OLD)).toHaveCount(0);
});

test('E2E-08 status change writes Mới to toast and activity log (K8, W1)', async ({ page }) => {
  await page.goto('/tasks/1');
  await page.getByRole('heading', { name: 'Thông tin chi tiết' }).waitFor();
  const form = page.locator('form').first();
  await form.locator('select').nth(2).selectOption('todo');
  await form.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(page.getByText(/sang Mới/).first()).toBeVisible();
  await page.goto('/');
  await page.getByText('Hoạt động gần đây').waitFor();
  const body = await page.locator('body').innerText();
  expect(body).toContain('sang Mới');
  expect(body).not.toContain(OLD);
});

test('E2E-09 other status labels unchanged (K10)', async ({ page }) => {
  await page.goto('/tasks');
  await page.getByText(/Tìm thấy \d+ công việc/).waitFor();
  const body = await page.locator('body').innerText();
  for (const label of ['Đang làm', 'Đang review', 'Hoàn thành']) expect(body).toContain(label);
});

test('E2E-10 API still stores todo key (K12)', async ({ request }) => {
  const res = await request.get('/api/tasks?status=todo&limit=100');
  expect(res.ok()).toBeTruthy();
  const payload = await res.json();
  expect(payload.data.length).toBeGreaterThan(0);
  for (const task of payload.data) expect(task.status).toBe('todo');
});

test('E2E-11 bulk route writes Mới activity label (W2)', async ({ request }) => {
  const res = await request.patch('/api/tasks/bulk', { data: { ids: [14], status: 'todo' } });
  expect(res.ok()).toBeTruthy();
  const dash = await request.get('/api/dashboard');
  const payload = await dash.json();
  const summary = payload.recentActivities[0].summary;
  expect(summary).toContain('sang "Mới"');
});

test('E2E-12 board has no horizontal overflow at 375px (responsive)', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/projects/1');
  await page.getByText('Design System v2').first().waitFor();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});

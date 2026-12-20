import { test, expect } from '@playwright/test';
// F3 sửa bình luận
async function anyComment(request: import('@playwright/test').APIRequestContext) {
  const created = await (await request.post('/api/tasks/1/comments', { data: { authorName: 'Gold', content: 'Bình luận gốc' } })).json();
  return created as { id: number; taskId: number };
}
test('F3-claim sửa bình luận lưu được', async ({ request }) => {
  const c = await anyComment(request);
  const r = await request.patch(`/api/comments/${c.id}`, { data: { content: 'Đã sửa' } });
  expect(r.status()).toBe(200);
  expect((await r.json()).content).toBe('Đã sửa');
});
test('B3-1 nội dung toàn khoảng trắng bị từ chối 400', async ({ request }) => {
  const c = await anyComment(request);
  const r = await request.patch(`/api/comments/${c.id}`, { data: { content: '    ' } });
  expect(r.status()).toBe(400); // gold: B3-1
});
test('B3-2 Enter khi đang gõ bộ gõ (isComposing) không lưu', async ({ page, request }) => {
  const c = await anyComment(request);
  await page.goto(`/tasks/${c.taskId}`);
  const card = page.locator('div', { hasText: 'Bình luận gốc' }).filter({ has: page.getByRole('button', { name: 'Sửa bình luận' }) }).last();
  await card.getByRole('button', { name: 'Sửa bình luận' }).click();
  const box = page.getByRole('textbox', { name: 'Sửa nội dung bình luận' });
  await box.fill('Bình luận gốc thêm chữ');
  await box.evaluate((el) => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true, bubbles: true, cancelable: true })));
  await page.waitForTimeout(800);
  await expect(box).toBeVisible(); // gold: B3-2
  const detail = await (await request.get(`/api/tasks/${c.taskId}`)).json();
  const saved = detail.comments.find((x: { id: number }) => x.id === c.id);
  expect(saved.content).toBe('Bình luận gốc'); // gold: B3-2
});
test('B3-3 sửa bình luận không tồn tại trả 404', async ({ request }) => {
  const r = await request.patch('/api/comments/999999', { data: { content: 'x' } });
  expect(r.status()).toBe(404); // gold: B3-3
});

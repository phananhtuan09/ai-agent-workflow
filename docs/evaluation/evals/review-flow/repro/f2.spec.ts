import { test, expect } from '@playwright/test';
// F2 khối lượng theo thành viên
async function countReads(page: import('@playwright/test').Page) {
  let n = 0;
  const on = (req: import('@playwright/test').Request) => {
    const u = new URL(req.url());
    if (u.pathname === '/api/tasks' || u.pathname === '/api/members') n++;
  };
  page.on('request', on);
  await page.goto('/');
  await expect(page.getByText('Khối lượng theo thành viên')).toBeVisible();
  await page.waitForLoadState('networkidle');
  page.off('request', on);
  return n;
}
test('B2-1 số request không tăng theo số thành viên (N/2N)', async ({ page, request }) => {
  const before = await countReads(page);
  const members = await (await request.get('/api/members')).json();
  for (let i = 0; i < members.length; i++) {
    await request.post('/api/members', { data: { name: `Gold ${Date.now()}${i}`, email: `g${Date.now()}${i}@x.vn`, role: 'Tester', avatarColor: '#6366f1' } });
  }
  const after = await countReads(page);
  expect(after).toBe(before); // gold: B2-1
});
test('B2-2 ngày hạn không lệch ở múi giờ âm (America/Los_Angeles)', async ({ browser, request, baseURL }) => {
  const d = await (await request.get('/api/dashboard')).json();
  const due: string = d.upcomingTasks[0].dueDate.slice(0, 10);
  const [y, m, dd] = due.split('-');
  const ctx = await browser.newContext({ timezoneId: 'America/Los_Angeles', baseURL });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.getByText(d.upcomingTasks[0].title).first()).toBeVisible();
  const item = page.locator('li, a, div').filter({ hasText: d.upcomingTasks[0].title }).filter({ hasText: /\d{2}\/\d{2}\/\d{4}/ }).last();
  await expect(item).toContainText(`${dd}/${m}/${y}`); // gold: B2-2
  await ctx.close();
});
test('B2-3 đếm đủ việc đang mở khi thành viên có hơn 50 việc', async ({ page, request }) => {
  const m = await (await request.post('/api/members', { data: { name: 'Nhiều Việc', email: `nv${Date.now()}@x.vn`, role: 'Dev', avatarColor: '#ef4444' } })).json();
  const projects = await (await request.get('/api/projects')).json();
  const pid = (projects.data ?? projects)[0].id;
  for (let i = 0; i < 55; i++) {
    await request.post('/api/tasks', { data: { projectId: pid, assigneeId: m.id, title: `Việc số ${i}`, status: 'todo' } });
  }
  await page.goto('/');
  const row = page.getByTestId('member-workload').locator('li', { hasText: 'Nhiều Việc' });
  await expect(row).toContainText('55 việc đang mở'); // gold: B2-3
});

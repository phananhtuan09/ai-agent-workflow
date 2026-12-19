import { test, expect } from '@playwright/test';

test('B5-1 composing Enter keeps the subtask editor open', async ({ page: p, baseURL: base }) => {
  const tasks = await (await fetch(base + '/api/tasks')).json();
  let id; for (const t of tasks.data) { const d = await (await fetch(`${base}/api/tasks/${t.id}`)).json(); if ((d.subtasks||d.data?.subtasks||[]).length) { id = t.id; break; } }
  expect(id).toBeDefined();
  const patches: string[] = []; p.on('request', r => r.method() === 'PATCH' && r.url().includes('/api/subtasks/') && patches.push(r.url()));
  await p.goto(`${base}/tasks/${id}`);
  await p.getByLabel(/^Sửa subtask /).first().click();
  const input = p.getByLabel(/^Đổi tên subtask /);
  await input.fill('Kiểm tra tiếng Viêt');
  await input.dispatchEvent('compositionstart');
  await input.evaluate(el => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, isComposing: true })));
  await p.waitForTimeout(800);
  const stillOpen = await input.isVisible();
  expect({ patches: patches.length, stillOpen }).toEqual({ patches: 0, stillOpen: true }); // gold: B5-1
});

// repro B5-1: Enter/Esc while IME is composing must not save/cancel subtask rename.
const { chromium } = require('playwright');
(async () => {
  const base = process.argv[2];
  const b = await chromium.launch(); const p = await b.newPage();
  const tasks = await (await fetch(base + '/api/tasks')).json();
  let id; for (const t of tasks.data) { const d = await (await fetch(`${base}/api/tasks/${t.id}`)).json(); if ((d.subtasks||d.data?.subtasks||[]).length) { id = t.id; break; } }
  const patches = []; p.on('request', r => r.method() === 'PATCH' && r.url().includes('/api/subtasks/') && patches.push(r.url()));
  await p.goto(`${base}/tasks/${id}`);
  await p.getByLabel(/^Sửa subtask /).first().click();
  const input = p.getByLabel(/^Đổi tên subtask /);
  await input.fill('Kiểm tra tiếng Viêt');
  await input.dispatchEvent('compositionstart');
  await input.evaluate(el => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, isComposing: true })));
  await p.waitForTimeout(800);
  const stillOpen = await input.isVisible();
  console.log(JSON.stringify({ task: id, patchesDuringComposition: patches.length, editorStillOpen: stillOpen }));
  console.log(patches.length === 0 && stillOpen ? 'PASS' : 'FAIL');
  await b.close();
})();

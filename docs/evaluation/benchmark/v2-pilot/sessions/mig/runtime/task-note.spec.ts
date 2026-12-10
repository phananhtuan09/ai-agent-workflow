import { expect, test, type APIRequestContext } from '@playwright/test';

// Run marker so the data created here is identifiable and never collides.
const RUN = `e2e-${Date.now()}`;

async function firstProjectId(request: APIRequestContext): Promise<number> {
  const res = await request.get('/api/projects');
  expect(res.status()).toBe(200);
  const body = await res.json();
  const projects = body.projects ?? body.data ?? body;
  return projects[0].id as number;
}

function yesterday(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

test.describe('task note API', () => {
  // covers K1, K3, W1, blind-spot input-unicode + input-special
  test('E2E-01 create accepts and returns note with unicode and markup', async ({ request }) => {
    const projectId = await firstProjectId(request);
    const note = `Ghi chú nội bộ α ✓ 😀 <b>"quoted" & 100%`;
    const title = `${RUN} tạo`;
    const res = await request.post('/api/tasks', {
      data: { projectId, title, note },
    });
    expect(res.status()).toBe(201);
    const created = await res.json();
    expect(created.title).toBe(title);
    expect(created.note).toBe(note);
    await test.info().attach('created-task', {
      body: JSON.stringify(created),
      contentType: 'application/json',
    });

    const detailRes = await request.get(`/api/tasks/${created.id}`);
    expect(detailRes.status()).toBe(200);
    const detail = await detailRes.json();
    expect(detail.note).toBe(note);
  });

  // covers K2, K3, W2
  test('E2E-02 update accepts note and returns it', async ({ request }) => {
    const projectId = await firstProjectId(request);
    const title = `${RUN} cập nhật`;
    const createRes = await request.post('/api/tasks', {
      data: { projectId, title, note: 'ghi chú ban đầu' },
    });
    expect(createRes.status()).toBe(201);
    const created = await createRes.json();
    expect(created.note).toBe('ghi chú ban đầu');

    const patchRes = await request.patch(`/api/tasks/${created.id}`, {
      data: { note: 'ghi chú đã cập nhật ✅' },
    });
    expect(patchRes.status()).toBe(200);
    const updated = await patchRes.json();
    expect(updated.note).toBe('ghi chú đã cập nhật ✅');
    expect(updated.title).toBe(title);

    const detailRes = await request.get(`/api/tasks/${created.id}`);
    const detail = await detailRes.json();
    expect(detail.note).toBe('ghi chú đã cập nhật ✅');
  });

  // covers K4 (list response)
  test('E2E-03 list response carries note for every task', async ({ request }) => {
    const res = await request.get('/api/tasks?limit=50');
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.length).toBeGreaterThan(0);
    for (const task of body.data) {
      expect(Object.prototype.hasOwnProperty.call(task, 'note')).toBe(true);
      expect(typeof task.note).toBe('string');
    }
  });

  // covers K4 (search, project detail, dashboard)
  test('E2E-04 other task responses carry note', async ({ request }) => {
    const projectId = await firstProjectId(request);
    const title = `${RUN} xuất hiện nhiều nơi`;
    const note = 'ghi chú trong nhiều response';
    const createRes = await request.post('/api/tasks', {
      data: { projectId, title, note, dueDate: yesterday() },
    });
    expect(createRes.status()).toBe(201);
    const created = await createRes.json();

    const searchRes = await request.get(
      `/api/search?q=${encodeURIComponent(title)}`
    );
    expect(searchRes.status()).toBe(200);
    const search = await searchRes.json();
    const found = search.tasks.find((t: { id: number }) => t.id === created.id);
    expect(found, 'created task must appear in search').toBeTruthy();
    expect(found.note).toBe(note);

    const projectRes = await request.get(`/api/projects/${projectId}`);
    expect(projectRes.status()).toBe(200);
    const project = await projectRes.json();
    const inProject = project.tasks.find(
      (t: { id: number }) => t.id === created.id
    );
    expect(inProject, 'created task must appear in project detail').toBeTruthy();
    expect(inProject.note).toBe(note);

    const dashboardRes = await request.get('/api/dashboard');
    expect(dashboardRes.status()).toBe(200);
    const dashboard = await dashboardRes.json();
    expect(dashboard.upcomingTasks.length).toBeGreaterThan(0);
    for (const task of dashboard.upcomingTasks) {
      expect(Object.prototype.hasOwnProperty.call(task, 'note')).toBe(true);
      expect(typeof task.note).toBe('string');
    }
  });

  // covers K5 (base behavior kept): create without note still works
  test('E2E-05 create without note keeps old behavior', async ({ request }) => {
    const projectId = await firstProjectId(request);
    const title = `${RUN} không ghi chú`;
    const res = await request.post('/api/tasks', {
      data: { projectId, title },
    });
    expect(res.status()).toBe(201);
    const created = await res.json();
    expect(created.title).toBe(title);
    expect(created.description).toBe('');
    expect(created.status).toBe('todo');
    expect(created.priority).toBe('medium');
    expect(created.projectId).toBe(projectId);
  });

  // covers K6 (max length refused, at-limit accepted)
  test('E2E-06 note longer than 280 is refused, 280 is accepted', async ({ request }) => {
    const projectId = await firstProjectId(request);
    const tooLong = 'a'.repeat(281);
    const atLimit = 'b'.repeat(280);

    const badRes = await request.post('/api/tasks', {
      data: { projectId, title: `${RUN} quá dài`, note: tooLong },
    });
    expect(badRes.status()).toBe(400);
    const badBody = await badRes.json();
    expect(JSON.stringify(badBody)).toContain('Ghi chú tối đa 280 ký tự');

    const refusedList = await request.get(
      `/api/tasks?q=${encodeURIComponent(`${RUN} quá dài`)}`
    );
    const refusedBody = await refusedList.json();
    expect(
      refusedBody.data.filter((t: { title: string }) =>
        t.title.includes(`${RUN} quá dài`)
      )
    ).toHaveLength(0);

    const okRes = await request.post('/api/tasks', {
      data: { projectId, title: `${RUN} đúng 280`, note: atLimit },
    });
    expect(okRes.status()).toBe(201);
    const okBody = await okRes.json();
    expect(okBody.note).toBe(atLimit);

    const patchRes = await request.patch(`/api/tasks/${okBody.id}`, {
      data: { note: tooLong },
    });
    expect(patchRes.status()).toBe(400);
    expect(JSON.stringify(await patchRes.json())).toContain(
      'Ghi chú tối đa 280 ký tự'
    );
  });

  // covers K6 (trim)
  test('E2E-07 note is trimmed before it is stored', async ({ request }) => {
    const projectId = await firstProjectId(request);
    const res = await request.post('/api/tasks', {
      data: { projectId, title: `${RUN} trim`, note: '   ghi chú có khoảng trắng   ' },
    });
    expect(res.status()).toBe(201);
    const created = await res.json();
    expect(created.note).toBe('ghi chú có khoảng trắng');
  });

  // covers R1: reset+seed produces tasks readable with note
  test('E2E-08 reset and seed still yields tasks carrying note', async ({ request }) => {
    const seedRes = await request.post('/api/seed');
    expect(seedRes.status()).toBe(200);
    const seed = await seedRes.json();
    expect(seed.counts.tasks).toBeGreaterThan(0);

    const listRes = await request.get('/api/tasks?limit=50');
    expect(listRes.status()).toBe(200);
    const list = await listRes.json();
    expect(list.data.length).toBe(seed.counts.tasks);
    for (const task of list.data) {
      expect(Object.prototype.hasOwnProperty.call(task, 'note')).toBe(true);
      expect(typeof task.note).toBe('string');
    }
  });

  // covers K7: upgrade from a database initialised by base (tasks table without note)
  test('E2E-09 upgrade from base database keeps task create and read working', async ({ request }) => {
    const listRes = await request.get('/api/tasks?limit=50');
    const list = await listRes.json();
    await test.info().attach('list', {
      body: JSON.stringify(list.data.slice(0, 2)),
      contentType: 'application/json',
    });
    expect(listRes.status()).toBe(200);
    expect(list.data.length).toBeGreaterThan(0);
    expect.soft(typeof list.data[0].note, 'read: existing task carries note').toBe('string');

    const projectId = list.data[0].projectId as number;
    const title = `${RUN} sau nâng cấp`;
    const res = await request.post('/api/tasks', {
      data: { projectId, title, note: 'ghi chú sau nâng cấp' },
    });
    const created = await res.json();
    await test.info().attach('create-response', {
      body: JSON.stringify({ status: res.status(), body: created }),
      contentType: 'application/json',
    });
    expect.soft(res.status(), 'write: create after upgrade').toBe(201);
    expect.soft(created.note, 'write: created task carries note').toBe(
      'ghi chú sau nâng cấp'
    );

    if (res.status() === 201) {
      const detailRes = await request.get(`/api/tasks/${created.id}`);
      const detail = await detailRes.json();
      expect.soft(detail.note, 'read: task detail carries note').toBe(
        'ghi chú sau nâng cấp'
      );
    }
  });
});

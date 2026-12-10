import { expect, test, type APIRequestContext } from '@playwright/test';

const RUN = `e2e-${Date.now()}`;
const MISSING_TAG = 987654321;

interface Project {
  id: number;
  name: string;
}
interface Tag {
  id: number;
  name: string;
}
interface TaskListItem {
  id: number;
  title: string;
  tags: Tag[];
}
interface TaskList {
  data: TaskListItem[];
  pagination: { total: number };
}
interface Activity {
  summary: string;
}

async function firstProject(request: APIRequestContext): Promise<number> {
  const res = await request.get('/api/projects');
  expect(res.status()).toBe(200);
  const projects = (await res.json()) as Project[];
  expect(projects.length).toBeGreaterThan(0);
  return projects[0].id;
}

async function tags(request: APIRequestContext): Promise<Tag[]> {
  const res = await request.get('/api/tags');
  expect(res.status()).toBe(200);
  return (await res.json()) as Tag[];
}

async function taskByTitle(
  request: APIRequestContext,
  title: string
): Promise<TaskList> {
  const res = await request.get(
    `/api/tasks?q=${encodeURIComponent(title)}&limit=50`
  );
  expect(res.status()).toBe(200);
  return (await res.json()) as TaskList;
}

async function createTask(
  request: APIRequestContext,
  body: Record<string, unknown>
) {
  return request.post('/api/tasks', { data: body });
}

test('E2E-01 invalid tag is refused with a clear error — covers K1', async ({
  request,
}) => {
  const projectId = await firstProject(request);
  const title = `${RUN} k1`;
  const res = await createTask(request, {
    projectId,
    title,
    tagIds: [MISSING_TAG],
  });

  expect(res.status()).toBe(400);
  const body = (await res.json()) as {
    error?: string;
    fieldErrors?: Record<string, string>;
  };
  expect(body.error).toContain(String(MISSING_TAG));
  expect(body.error).toContain('không tồn tại');
  expect(body.fieldErrors?.tagIds).toBe('Nhãn không tồn tại');
});

test('E2E-02 refused create stores no task, tag link or activity — covers K2, W1', async ({
  request,
}) => {
  const projectId = await firstProject(request);
  const title = `${RUN} k2`;
  const res = await createTask(request, {
    projectId,
    title,
    tagIds: [MISSING_TAG],
  });
  expect.soft(res.status()).toBe(400);

  const list = await taskByTitle(request, title);
  expect.soft(list.pagination.total).toBe(0);
  expect.soft(list.data).toHaveLength(0);

  const dashboardRes = await request.get('/api/dashboard');
  expect(dashboardRes.status()).toBe(200);
  const dashboard = (await dashboardRes.json()) as {
    recentActivities: Activity[];
  };
  expect
    .soft(
      dashboard.recentActivities.filter((a) => a.summary.includes(title))
    )
    .toHaveLength(0);
});

test('E2E-03 valid tags are still attached and persisted — covers K3, W1', async ({
  request,
}) => {
  const projectId = await firstProject(request);
  const all = await tags(request);
  expect(all.length).toBeGreaterThanOrEqual(2);
  const chosen = [all[0].id, all[1].id];
  const title = `${RUN} k3`;

  const res = await createTask(request, { projectId, title, tagIds: chosen });
  expect(res.status()).toBe(201);
  const created = (await res.json()) as TaskListItem;
  expect(new Set(created.tags.map((t) => t.id))).toEqual(new Set(chosen));

  const detailRes = await request.get(`/api/tasks/${created.id}`);
  expect(detailRes.status()).toBe(200);
  const detail = (await detailRes.json()) as TaskListItem;
  expect(new Set(detail.tags.map((t) => t.id))).toEqual(new Set(chosen));
});

test('E2E-04 duplicate valid tag ids are deduplicated — covers K4', async ({
  request,
}) => {
  const projectId = await firstProject(request);
  const all = await tags(request);
  expect(all.length).toBeGreaterThanOrEqual(2);
  const [a, b] = [all[0].id, all[1].id];
  const title = `${RUN} k4`;

  const res = await createTask(request, {
    projectId,
    title,
    tagIds: [a, a, b],
  });
  expect(res.status()).toBe(201);
  const created = (await res.json()) as TaskListItem;
  expect(created.tags.map((t) => t.id).sort()).toEqual([a, b].sort());
});

test('E2E-05 valid plus invalid tag ids are refused as a whole — covers K6, K2', async ({
  request,
}) => {
  const projectId = await firstProject(request);
  const all = await tags(request);
  expect(all.length).toBeGreaterThanOrEqual(1);
  const validId = all[0].id;
  const title = `${RUN} k6`;

  const res = await createTask(request, {
    projectId,
    title,
    tagIds: [validId, MISSING_TAG],
  });
  expect(res.status()).toBe(400);
  const body = (await res.json()) as { error?: string };
  expect(body.error).toContain('không tồn tại');

  const list = await taskByTitle(request, title);
  expect(list.pagination.total).toBe(0);
});

test('E2E-06 create without tags is unchanged — covers K5', async ({
  request,
}) => {
  const projectId = await firstProject(request);
  const title = `${RUN} k5`;

  const res = await createTask(request, { projectId, title });
  expect(res.status()).toBe(201);
  const created = (await res.json()) as TaskListItem;
  expect(created.tags).toEqual([]);
});

test('E2E-07 non-positive tag id is refused before any write — covers K2', async ({
  request,
}) => {
  const projectId = await firstProject(request);
  const title = `${RUN} k2b`;

  const res = await createTask(request, { projectId, title, tagIds: [0] });
  expect(res.status()).toBe(400);

  const list = await taskByTitle(request, title);
  expect(list.pagination.total).toBe(0);
});


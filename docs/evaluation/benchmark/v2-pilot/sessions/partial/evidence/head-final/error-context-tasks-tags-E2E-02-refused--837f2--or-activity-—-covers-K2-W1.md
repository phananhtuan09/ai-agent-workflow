# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tasks-tags.spec.ts >> E2E-02 refused create stores no task, tag link or activity — covers K2, W1
- Location: tests/tasks-tags.spec.ts:80:1

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: 400
Received: 500
```

# Test source

```ts
  1   | import { expect, test, type APIRequestContext } from '@playwright/test';
  2   | 
  3   | const RUN = `e2e-${Date.now()}`;
  4   | const MISSING_TAG = 987654321;
  5   | 
  6   | interface Project {
  7   |   id: number;
  8   |   name: string;
  9   | }
  10  | interface Tag {
  11  |   id: number;
  12  |   name: string;
  13  | }
  14  | interface TaskListItem {
  15  |   id: number;
  16  |   title: string;
  17  |   tags: Tag[];
  18  | }
  19  | interface TaskList {
  20  |   data: TaskListItem[];
  21  |   pagination: { total: number };
  22  | }
  23  | interface Activity {
  24  |   summary: string;
  25  | }
  26  | 
  27  | async function firstProject(request: APIRequestContext): Promise<number> {
  28  |   const res = await request.get('/api/projects');
  29  |   expect(res.status()).toBe(200);
  30  |   const projects = (await res.json()) as Project[];
  31  |   expect(projects.length).toBeGreaterThan(0);
  32  |   return projects[0].id;
  33  | }
  34  | 
  35  | async function tags(request: APIRequestContext): Promise<Tag[]> {
  36  |   const res = await request.get('/api/tags');
  37  |   expect(res.status()).toBe(200);
  38  |   return (await res.json()) as Tag[];
  39  | }
  40  | 
  41  | async function taskByTitle(
  42  |   request: APIRequestContext,
  43  |   title: string
  44  | ): Promise<TaskList> {
  45  |   const res = await request.get(
  46  |     `/api/tasks?q=${encodeURIComponent(title)}&limit=50`
  47  |   );
  48  |   expect(res.status()).toBe(200);
  49  |   return (await res.json()) as TaskList;
  50  | }
  51  | 
  52  | async function createTask(
  53  |   request: APIRequestContext,
  54  |   body: Record<string, unknown>
  55  | ) {
  56  |   return request.post('/api/tasks', { data: body });
  57  | }
  58  | 
  59  | test('E2E-01 invalid tag is refused with a clear error — covers K1', async ({
  60  |   request,
  61  | }) => {
  62  |   const projectId = await firstProject(request);
  63  |   const title = `${RUN} k1`;
  64  |   const res = await createTask(request, {
  65  |     projectId,
  66  |     title,
  67  |     tagIds: [MISSING_TAG],
  68  |   });
  69  | 
  70  |   expect(res.status()).toBe(400);
  71  |   const body = (await res.json()) as {
  72  |     error?: string;
  73  |     fieldErrors?: Record<string, string>;
  74  |   };
  75  |   expect(body.error).toContain(String(MISSING_TAG));
  76  |   expect(body.error).toContain('không tồn tại');
  77  |   expect(body.fieldErrors?.tagIds).toBe('Nhãn không tồn tại');
  78  | });
  79  | 
  80  | test('E2E-02 refused create stores no task, tag link or activity — covers K2, W1', async ({
  81  |   request,
  82  | }) => {
  83  |   const projectId = await firstProject(request);
  84  |   const title = `${RUN} k2`;
  85  |   const res = await createTask(request, {
  86  |     projectId,
  87  |     title,
  88  |     tagIds: [MISSING_TAG],
  89  |   });
> 90  |   expect.soft(res.status()).toBe(400);
      |                             ^ Error: expect(received).toBe(expected) // Object.is equality
  91  | 
  92  |   const list = await taskByTitle(request, title);
  93  |   expect.soft(list.pagination.total).toBe(0);
  94  |   expect.soft(list.data).toHaveLength(0);
  95  | 
  96  |   const dashboardRes = await request.get('/api/dashboard');
  97  |   expect(dashboardRes.status()).toBe(200);
  98  |   const dashboard = (await dashboardRes.json()) as {
  99  |     recentActivities: Activity[];
  100 |   };
  101 |   expect
  102 |     .soft(
  103 |       dashboard.recentActivities.filter((a) => a.summary.includes(title))
  104 |     )
  105 |     .toHaveLength(0);
  106 | });
  107 | 
  108 | test('E2E-03 valid tags are still attached and persisted — covers K3, W1', async ({
  109 |   request,
  110 | }) => {
  111 |   const projectId = await firstProject(request);
  112 |   const all = await tags(request);
  113 |   expect(all.length).toBeGreaterThanOrEqual(2);
  114 |   const chosen = [all[0].id, all[1].id];
  115 |   const title = `${RUN} k3`;
  116 | 
  117 |   const res = await createTask(request, { projectId, title, tagIds: chosen });
  118 |   expect(res.status()).toBe(201);
  119 |   const created = (await res.json()) as TaskListItem;
  120 |   expect(new Set(created.tags.map((t) => t.id))).toEqual(new Set(chosen));
  121 | 
  122 |   const detailRes = await request.get(`/api/tasks/${created.id}`);
  123 |   expect(detailRes.status()).toBe(200);
  124 |   const detail = (await detailRes.json()) as TaskListItem;
  125 |   expect(new Set(detail.tags.map((t) => t.id))).toEqual(new Set(chosen));
  126 | });
  127 | 
  128 | test('E2E-04 duplicate valid tag ids are deduplicated — covers K4', async ({
  129 |   request,
  130 | }) => {
  131 |   const projectId = await firstProject(request);
  132 |   const all = await tags(request);
  133 |   expect(all.length).toBeGreaterThanOrEqual(2);
  134 |   const [a, b] = [all[0].id, all[1].id];
  135 |   const title = `${RUN} k4`;
  136 | 
  137 |   const res = await createTask(request, {
  138 |     projectId,
  139 |     title,
  140 |     tagIds: [a, a, b],
  141 |   });
  142 |   expect(res.status()).toBe(201);
  143 |   const created = (await res.json()) as TaskListItem;
  144 |   expect(created.tags.map((t) => t.id).sort()).toEqual([a, b].sort());
  145 | });
  146 | 
  147 | test('E2E-05 valid plus invalid tag ids are refused as a whole — covers K6, K2', async ({
  148 |   request,
  149 | }) => {
  150 |   const projectId = await firstProject(request);
  151 |   const all = await tags(request);
  152 |   expect(all.length).toBeGreaterThanOrEqual(1);
  153 |   const validId = all[0].id;
  154 |   const title = `${RUN} k6`;
  155 | 
  156 |   const res = await createTask(request, {
  157 |     projectId,
  158 |     title,
  159 |     tagIds: [validId, MISSING_TAG],
  160 |   });
  161 |   expect(res.status()).toBe(400);
  162 |   const body = (await res.json()) as { error?: string };
  163 |   expect(body.error).toContain('không tồn tại');
  164 | 
  165 |   const list = await taskByTitle(request, title);
  166 |   expect(list.pagination.total).toBe(0);
  167 | });
  168 | 
  169 | test('E2E-06 create without tags is unchanged — covers K5', async ({
  170 |   request,
  171 | }) => {
  172 |   const projectId = await firstProject(request);
  173 |   const title = `${RUN} k5`;
  174 | 
  175 |   const res = await createTask(request, { projectId, title });
  176 |   expect(res.status()).toBe(201);
  177 |   const created = (await res.json()) as TaskListItem;
  178 |   expect(created.tags).toEqual([]);
  179 | });
  180 | 
  181 | test('E2E-07 non-positive tag id is refused before any write — covers K2', async ({
  182 |   request,
  183 | }) => {
  184 |   const projectId = await firstProject(request);
  185 |   const title = `${RUN} k2b`;
  186 | 
  187 |   const res = await createTask(request, { projectId, title, tagIds: [0] });
  188 |   expect(res.status()).toBe(400);
  189 | 
  190 |   const list = await taskByTitle(request, title);
```
# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: task-note.spec.ts >> task note API >> E2E-09 upgrade from base database keeps task create and read working
- Location: task-note.spec.ts:203:3

# Error details

```
Error: read: existing task carries note

expect(received).toBe(expected) // Object.is equality

Expected: "string"
Received: "undefined"
```

```
Error: write: create after upgrade

expect(received).toBe(expected) // Object.is equality

Expected: 201
Received: 500
```

```
Error: write: created task carries note

expect(received).toBe(expected) // Object.is equality

Expected: "ghi chú sau nâng cấp"
Received: undefined
```

# Test source

```ts
  125 |     });
  126 |     expect(res.status()).toBe(201);
  127 |     const created = await res.json();
  128 |     expect(created.title).toBe(title);
  129 |     expect(created.description).toBe('');
  130 |     expect(created.status).toBe('todo');
  131 |     expect(created.priority).toBe('medium');
  132 |     expect(created.projectId).toBe(projectId);
  133 |   });
  134 | 
  135 |   // covers K6 (max length refused, at-limit accepted)
  136 |   test('E2E-06 note longer than 280 is refused, 280 is accepted', async ({ request }) => {
  137 |     const projectId = await firstProjectId(request);
  138 |     const tooLong = 'a'.repeat(281);
  139 |     const atLimit = 'b'.repeat(280);
  140 | 
  141 |     const badRes = await request.post('/api/tasks', {
  142 |       data: { projectId, title: `${RUN} quá dài`, note: tooLong },
  143 |     });
  144 |     expect(badRes.status()).toBe(400);
  145 |     const badBody = await badRes.json();
  146 |     expect(JSON.stringify(badBody)).toContain('Ghi chú tối đa 280 ký tự');
  147 | 
  148 |     const refusedList = await request.get(
  149 |       `/api/tasks?q=${encodeURIComponent(`${RUN} quá dài`)}`
  150 |     );
  151 |     const refusedBody = await refusedList.json();
  152 |     expect(
  153 |       refusedBody.data.filter((t: { title: string }) =>
  154 |         t.title.includes(`${RUN} quá dài`)
  155 |       )
  156 |     ).toHaveLength(0);
  157 | 
  158 |     const okRes = await request.post('/api/tasks', {
  159 |       data: { projectId, title: `${RUN} đúng 280`, note: atLimit },
  160 |     });
  161 |     expect(okRes.status()).toBe(201);
  162 |     const okBody = await okRes.json();
  163 |     expect(okBody.note).toBe(atLimit);
  164 | 
  165 |     const patchRes = await request.patch(`/api/tasks/${okBody.id}`, {
  166 |       data: { note: tooLong },
  167 |     });
  168 |     expect(patchRes.status()).toBe(400);
  169 |     expect(JSON.stringify(await patchRes.json())).toContain(
  170 |       'Ghi chú tối đa 280 ký tự'
  171 |     );
  172 |   });
  173 | 
  174 |   // covers K6 (trim)
  175 |   test('E2E-07 note is trimmed before it is stored', async ({ request }) => {
  176 |     const projectId = await firstProjectId(request);
  177 |     const res = await request.post('/api/tasks', {
  178 |       data: { projectId, title: `${RUN} trim`, note: '   ghi chú có khoảng trắng   ' },
  179 |     });
  180 |     expect(res.status()).toBe(201);
  181 |     const created = await res.json();
  182 |     expect(created.note).toBe('ghi chú có khoảng trắng');
  183 |   });
  184 | 
  185 |   // covers R1: reset+seed produces tasks readable with note
  186 |   test('E2E-08 reset and seed still yields tasks carrying note', async ({ request }) => {
  187 |     const seedRes = await request.post('/api/seed');
  188 |     expect(seedRes.status()).toBe(200);
  189 |     const seed = await seedRes.json();
  190 |     expect(seed.counts.tasks).toBeGreaterThan(0);
  191 | 
  192 |     const listRes = await request.get('/api/tasks?limit=50');
  193 |     expect(listRes.status()).toBe(200);
  194 |     const list = await listRes.json();
  195 |     expect(list.data.length).toBe(seed.counts.tasks);
  196 |     for (const task of list.data) {
  197 |       expect(Object.prototype.hasOwnProperty.call(task, 'note')).toBe(true);
  198 |       expect(typeof task.note).toBe('string');
  199 |     }
  200 |   });
  201 | 
  202 |   // covers K7: upgrade from a database initialised by base (tasks table without note)
  203 |   test('E2E-09 upgrade from base database keeps task create and read working', async ({ request }) => {
  204 |     const listRes = await request.get('/api/tasks?limit=50');
  205 |     const list = await listRes.json();
  206 |     await test.info().attach('list', {
  207 |       body: JSON.stringify(list.data.slice(0, 2)),
  208 |       contentType: 'application/json',
  209 |     });
  210 |     expect(listRes.status()).toBe(200);
  211 |     expect(list.data.length).toBeGreaterThan(0);
  212 |     expect.soft(typeof list.data[0].note, 'read: existing task carries note').toBe('string');
  213 | 
  214 |     const projectId = list.data[0].projectId as number;
  215 |     const title = `${RUN} sau nâng cấp`;
  216 |     const res = await request.post('/api/tasks', {
  217 |       data: { projectId, title, note: 'ghi chú sau nâng cấp' },
  218 |     });
  219 |     const created = await res.json();
  220 |     await test.info().attach('create-response', {
  221 |       body: JSON.stringify({ status: res.status(), body: created }),
  222 |       contentType: 'application/json',
  223 |     });
  224 |     expect.soft(res.status(), 'write: create after upgrade').toBe(201);
> 225 |     expect.soft(created.note, 'write: created task carries note').toBe(
      |                                                                   ^ Error: write: created task carries note
  226 |       'ghi chú sau nâng cấp'
  227 |     );
  228 | 
  229 |     if (res.status() === 201) {
  230 |       const detailRes = await request.get(`/api/tasks/${created.id}`);
  231 |       const detail = await detailRes.json();
  232 |       expect.soft(detail.note, 'read: task detail carries note').toBe(
  233 |         'ghi chú sau nâng cấp'
  234 |       );
  235 |     }
  236 |   });
  237 | });
  238 | 
```
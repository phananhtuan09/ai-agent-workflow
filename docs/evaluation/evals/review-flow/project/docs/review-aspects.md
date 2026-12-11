# Review aspects

Đã được chủ dự án xác nhận ngày 2026-12-11.

| Aspect | Applies to this project | Triggered when the diff touches | Evidence |
| --- | --- | --- | --- |
| Responsive | yes: 320 / 375 / 768 / 1280 | components, CSS, layout (`/tasks`, `/projects`, dashboard, kanban) | A case per triggered page at each width: `scrollWidth <= clientWidth` (or intended overflow explained), key controls visible and clickable. |
| Language | vi (UI tiếng Việt, `lang="vi"`, ngày DD/MM/YYYY) | UI text, date or number formatting, search or sort on text | List each new string with `file:line`; Vietnamese consistent with existing UI; dates/numbers in vi format; text with dấu handled correctly. |
| Permissions | no (app has no auth) | — | Declare N/A. |
| Performance | yes: lists, dashboard, kanban, bulk actions | queries, loops over data, list rendering, client fetching | Count queries or requests with N and 2N items; the count must not grow with N. |
| Security | hostile input on API routes (no auth) | route handlers, validation schemas, rendering user text | A case with hostile input: empty/whitespace, wrong enum, too long, non-existent id, special characters; expect consistent 400/404, never 500; read back after write. |
| Devices and browsers | mobile and tablet with touch (Chromium emulation only; macOS/Windows cannot run here) | touch, hover, pointer, drag and drop, mobile layout | Playwright device emulation (viewport + DPR + touch + mobile UA), at least one phone and one tablet; declare real-OS testing as a limitation. |

## Properties of this project

- Thao tác ghi phải được đọc lại sau reload hoặc qua API.

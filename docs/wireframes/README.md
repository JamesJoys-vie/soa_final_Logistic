# Compact UI — wireframe proposal

A proposal for a compact, minimal frontend for Logistics Warehouse. It keeps every page, role rule and API call the app has today. It changes the shell, the density, and where actions live.

**Open [`index.html`](index.html) in a browser** to see the wireframes. It needs no build. Inter loads from Google Fonts when you're online; offline, the page falls back to Segoe UI. There are 12 frames, each with numbered notes. [`wireframe.css`](wireframe.css) is the kit they are drawn with.

| # | Frame | Roles |
|---|---|---|
| 0 | Tokens & parts | — |
| 1 | Inventory › Stock | all |
| 2 | Inventory › Movements | all |
| 3 | Inventory › Flags, Shipment › Trips (collapsed rail) | all / Manager |
| 4 | Requests: list + detail, with the manager's decision | Manager |
| 5 | New request drawer | Staff (same for all) |
| 6 | Shipment › Vehicles board | Manager, Authorized staff |
| 7 | Assign goods drawer | Manager, Authorized staff |
| 8 | Shipment › Approvals | Manager |
| 9 | Shipment › My assignments | Authorized staff |
| 10 | 30-second confirmation, Sign in | Manager / all |
| 11 | Narrow screens (≤ 768 px) | all |

## What this fixes

What the current build does, and what each frame changes:

- **Two visual systems.** Inventory and Requests use about 1,000 lines of custom CSS ([`index.css`](../../frontend/src/index.css)). The Shipment pages use Ant Design. The two look different.
  Proposal: one Ant Design 5 theme with `compactAlgorithm`, and the custom stylesheet goes away.
- **Space spent before the data starts.** Every page opens with a hero banner, a Refresh button and a grid of KPI cards: 6 on Inventory, 4 on Requests. At about 700 px wide the six inventory cards stack into roughly 380 px.
  Proposal: a one-line page head and a single 56 px metric strip (frame 1). On Requests, a status filter with counts replaces the cards (frame 4).
- **Refresh buttons on pages that already poll** every 2–5 s.
  Proposal: a "Live" indicator in the topbar, and the buttons go.
- **The navbar** is a 72 px header with horizontal tabs. It grows to 7 tabs for the manager.
  Proposal: a left rail grouped into Inventory / Work / Shipment, filtered by role, with badges for waiting work. It collapses to 56 px. On phones it becomes a bottom tab bar.
- **Heavy styling.** Filled status pills, navy table headers and coloured card borders all compete for attention.
  Proposal: grayscale, with one accent for the next action. Status is a 7 px dot next to plain text.
- **A 10-column Requests table** with up to four buttons per row, plus separate modals for Suspend, Approve, Reject and History.
  Proposal: a 6-column list plus a detail panel. The decision is made inline in the panel and the history is shown there (frame 4).
- **Stock shortages appear only after submitting** an assignment, as a 409 with a table.
  Proposal: each line shows available stock as you type (frame 7). The server check and its 409 table stay as the final guard.

## Principles

1. **Data first.** The first table row starts about 250 px from the top of the window, even on Stock with its metric strip and filters (frame 1). On a 900 px tall laptop screen that leaves room for about 17 rows.
2. **One accent.** Blue (`#2563eb`, already the Ant Design `colorPrimary`) marks the next action only. Everything else is grayscale.
3. **Colour means something.** Green = done or in, amber = waiting or out, red = rejected, damaged or short, violet = suspended. It always appears with text.
4. **Show details on demand.** Item lists open from a count button, request details in a side panel, forms in drawers. Tables stay one line per row.
5. **No new backend.** Every number on these screens comes from an endpoint that exists today (see "Data" below).

## Navigation by role

| Rail group | Page | Route | Manager | Authorized staff | Staff | Badge |
|---|---|---|:-:|:-:|:-:|---|
| Inventory | Stock | `/inventory` | ✓ | ✓ | ✓ | |
| Inventory | Movements | `/inventory/movements` (was a tab) | ✓ | ✓ | ✓ | |
| Inventory | Flags | `/inventory/flags` (was a tab) | ✓ | ✓ | ✓ | open flags |
| Work | Requests | `/requests`, `/requests/:id` | ✓ | ✓ | ✓ | manager: pending; others: own open |
| Shipment | Vehicles | `/shipment/vehicles` | ✓ | ✓ | | |
| Shipment | Trips | `/shipment/trips` | ✓ | | | |
| Shipment | Approvals | `/shipment/approvals` | ✓ | | | waiting (red) |
| Shipment | My assignments | `/shipment/my-assignments` | | ✓ | | waiting on manager |

`/shipment/assign` stays as a route but opens the Assign drawer over Vehicles. It leaves the rail because you reach it from a truck card. The role filtering in [`menu.js`](../../frontend/src/app/menu.js) and [`shipment/routes.jsx`](../../frontend/src/features/shipment/routes.jsx) stays as it is. Only the presentation changes.

## Tokens

| Token | Value | Notes |
|---|---|---|
| Font | Inter (UI), JetBrains Mono (SKUs, IDs) | Replaces Plus Jakarta Sans |
| Body text | 13 px / 1.45 | |
| Page title | 17 px / 600 | |
| Column header | 11 px / 600, muted | No uppercase banner |
| Table row | 36 px (sub-rows 30 px) | Tabular numbers, right-aligned |
| Control height | 28 px (large 36 px in drawers and sign in) | |
| Topbar | 44 px | |
| Rail | 208 px, 56 px collapsed | Below 768 px it becomes a bottom tab bar |
| Radius | 6 px (cards and popovers 8 px) | |
| Spacing | 4 px grid | Page padding 16 × 20 |
| Neutrals | `#18181b` ink · `#71717a` muted · `#e4e4e7` line · `#fafafa` fill | |
| Accent | `#2563eb` | |
| Meaning | ok `#16a34a` · warn `#d97706` · bad `#dc2626` · hold `#7c3aed` · idle `#a1a1aa` | |

In Ant Design terms, roughly:

```jsx
import { ConfigProvider, theme } from 'antd';

<ConfigProvider
  theme={{
    algorithm: theme.compactAlgorithm,
    token: {
      colorPrimary: '#2563eb',
      colorText: '#18181b',
      colorTextSecondary: '#71717a',
      colorBorder: '#e4e4e7',
      colorBorderSecondary: '#e4e4e7',
      borderRadius: 6,
      fontSize: 13,
      fontFamily: "Inter, 'Segoe UI', system-ui, -apple-system, sans-serif",
    },
    components: {
      Layout: { headerHeight: 44, headerBg: '#ffffff', siderBg: '#fafafa' },
      Menu: { itemHeight: 30 },
      Table: { headerBg: '#fafafa', headerColor: '#71717a' },
    },
  }}
>
```

## Shared parts

| Part | Replaces | Used in |
|---|---|---|
| `AppShell` (rail + topbar + live indicator) | `Navbar`, `page-hero`, Refresh buttons | every page |
| `MetricStrip` | `StatCard` grids | Stock |
| `StatusDot` | `status-pill`, Ant Design `Tag` in tables | everywhere |
| `CountdownBar` / `CountdownRing` | `CountdownTimer`, shipment `Countdown` | Requests, Approvals, My assignments, confirmation |
| `ItemListPopover` (already built) | Ant Design expandable rows for a quick look | Movements, Flags, Trips, My assignments |
| `DetailPanel` | `HistoryModal`, `ActionRequestModal` | Requests |
| `Drawer` forms | `CreateRequestModal`, `AssignPage` card | New request, Assign goods |

## Data

Nothing on these screens needs a new endpoint:

- **Metric strip and the Available bars**: `GET /inventory/stock`, as now.
- **Movement and flag grouping and item lists**: `GET /inventory/stock/movements`, `GET /inventory/stock/flags` (these already return `sku`, `item_name` and, for flags, `boxes`).
- **Request counts per status**: count the single `GET /requests` list on the client, as the KPI cards already do.
- **Live availability while assigning**: `GET /inventory/stock`, polled while the drawer is open. The server's 409 `STOCK_INSUFFICIENT` stays the final check.
- **Rail badges**: from the lists those pages already poll, kept in one context so every page sees them.
- **Net change in the Movements footer, relative times**: worked out on the client.

Two small optional backend additions would help but are not required:
- a date filter on `/stock/movements` (the "Today" picker);
- a count-only endpoint for the badges, if polling the full lists turns out to be heavy.

## Suggested build order

1. **Theme and shell.** Switch the font to Inter, turn on `compactAlgorithm` and the tokens. Build `AppShell` with the rail, topbar and live indicator. Move Movements and Flags to their own routes. Every page benefits at once.
2. **Inventory.** Metric strip, chips, dense table, ⋯ row menu. Movements and Flags get the shared table. Delete the matching rules from `index.css`.
3. **Requests.** List plus detail panel with the inline decision (and the write-off prompt for Damaged), the `/requests/:id` route and the New request drawer. Delete the three request modals.
4. **Shipment.** Vehicles board as the default view (table as the alternative), Assign drawer with live availability, compact Approvals cards. Trips and My assignments only need the shared table style.
5. **Narrow screens.** Bottom tab bar, wrapped metric strip, two-line rows.

Each step can ship on its own. The backend tests and the Newman collection are unaffected, because routes and API calls stay the same.

## Decisions

| Question | Decision | What it means for the build |
|---|---|---|
| Font | **Inter** | Replace Plus Jakarta Sans in the Google Fonts link in [`frontend/index.html`](../../frontend/index.html) with `Inter:wght@400;500;600;700`, keep JetBrains Mono for codes, and set `fontFamily` in the theme. |
| Vehicles default view | **Board first** | `/shipment/vehicles` opens on the board. The Board / Table switch stays, and the last choice is remembered per user. |
| Confirm on approve | **Only for damage write-offs** | Approving a *Damaged* request opens a small prompt on the button: "Write off 4 boxes?", showing the on-hand change, with **Write off** / Cancel. Slow moving, No outbound trip and Other approvals change no stock, so Approve applies at once. Reject and Suspend need no prompt: the required note is the safeguard. |
| Dark mode | **Not planned** | Light theme only. Nothing in the tokens blocks adding it later. |

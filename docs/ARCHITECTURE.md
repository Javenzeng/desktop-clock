# Architecture — WhenDeck v1.3.0 stable baseline

## Trust and window lifecycle

Renderer → preload allowlist → `electron/main.js` → services/store.

`electron/main.js` exclusively coordinates `MainWindow` and `DockWindow`. Alarm and countdown schedulers receive an `openMainWindow(tab)` callback and never enumerate or manipulate BrowserWindow instances themselves.

## Release identity and local-data continuity

v1.3.0 changes the public product identity to **WhenDeck** while intentionally preserving compatibility identity used by the accepted v1.2.2 runtime:

- package name: `times`
- Windows app ID: `com.j.desktopclock`
- local store filename: `times-data.json`
- schema version: 4

This keeps existing local state on the same user-data path while allowing public product and artifact names to move to WhenDeck. The public repository retains the historical `desktop-clock` slug for continuity.

## External-link boundary

The renderer exposes only two project-level actions through preload:

- open Project Home;
- open Feedback & Issues.

The main process owns the fixed GitHub URLs. Renderer code does not pass arbitrary external URLs through these actions.

## Dock movement

The Dock has two surfaces with different interaction requirements:

- **Dial** — keeps renderer click-vs-drag arbitration because the same surface distinguishes click-to-expand from drag-to-move.
- **Expanded Panel** — uses the controlled renderer pointer-drag path only on the top grip.

The main process owns the movement invariant:

1. `dock-drag-start` snapshots the cursor and starting Dock bounds.
2. Each drag frame computes only new `x` / `y` values and calls `setBounds(...)` with the original width and height explicitly preserved.
3. Before persistence, Dock dimensions are normalized from `getDockSize(workArea, dockVisualMode)`, then snapped and stored.
4. On Windows, the frameless Dock disables `thickFrame` and rejects manual resize because Dock size changes are application-controlled.

This keeps movement independent from size and prevents DPI/rounding drift from accumulating or becoming persisted state.

## Alarm calculation

`electron/services/alarm-occurrence.js` owns canonical next-occurrence logic, including the existing five-minute grace period. Both the scheduler and compact Dock query the same logic; the Dock obtains it through the `alarms-get-next` IPC endpoint.

## Store

Schema 4 uses explicit migrations and future-schema read-only protection. Writes use a temporary file followed by atomic rename. Failed replacement does not copy over the live store and does not mutate the in-memory cache.

## Compact Dock updates

`store-changed` carries the changed key. The compact Dock refreshes only the affected slice; alarm-trigger events refresh the canonical next-alarm value.

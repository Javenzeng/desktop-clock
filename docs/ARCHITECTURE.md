# Architecture — Electron 1.2.2 development candidate

## Trust and window lifecycle

Renderer → preload allowlist → `electron/main.js` → services/store.

`electron/main.js` exclusively coordinates `MainWindow` and `DockWindow`. Alarm and countdown schedulers receive an `openMainWindow(tab)` callback and never enumerate or manipulate BrowserWindow instances themselves.

## Dock movement — current development state

The Dock has two surfaces with different interaction requirements:

- **Dial** — retains renderer click-vs-drag arbitration because the same surface must distinguish click-to-expand from drag-to-move.
- **Expanded Panel** — the current 1.2.2 candidate uses an Electron native frameless drag region on the top grip, with toolbar controls marked `no-drag`. The main process observes Dock movement and attempts to snap/persist placement.

### Known blocker

The native Panel drag approach is **not an accepted architecture outcome**. Human testing of the packaged 1.2.2 candidate on Windows shows that dragging the Panel can progressively enlarge the window, stop near a large/maximal size, and resume enlargement when dragging continues.

Therefore:

- do not treat the current Panel drag mechanism as resolved;
- do not infer runtime correctness from the existing structural drag test;
- diagnosis must consider BrowserWindow configuration, manual-move events, bounds animation, snap/persistence and any feedback between movement and size state;
- preserve Dial behavior unless a separate Human-approved redesign is required.

The public issue remains open until a newly packaged Windows artifact passes Human runtime testing.

## Alarm calculation

`electron/services/alarm-occurrence.js` owns the canonical next-occurrence logic, including the existing five-minute grace period. Both the scheduler and compact Dock query this same logic; the Dock obtains it through the `alarms-get-next` IPC endpoint.

## Store

Schema 4 uses explicit migrations and future-schema read-only protection. Writes use a temporary file followed by atomic rename. Failed replacement does not copy over the live store and does not mutate the in-memory cache.

## Compact Dock updates

`store-changed` carries the changed key. The compact Dock refreshes only the affected slice; alarm-trigger events refresh the canonical next-alarm value.

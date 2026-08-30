# Architecture — Electron 1.2.2 development candidate

## Trust and window lifecycle

Renderer → preload allowlist → `electron/main.js` → services/store.

`electron/main.js` exclusively coordinates `MainWindow` and `DockWindow`. Alarm and countdown schedulers receive an `openMainWindow(tab)` callback and never enumerate or manipulate BrowserWindow instances themselves.

## Dock movement — current development state

The Dock has two surfaces with different interaction requirements:

- **Dial** — retains renderer click-vs-drag arbitration because the same surface must distinguish click-to-expand from drag-to-move.
- **Expanded Panel** — now uses the same controlled renderer pointer-drag path only on the top grip. The failed native `-webkit-app-region: drag` attempt has been removed from the Panel handle.

The main process owns the movement invariant:

1. `dock-drag-start` snapshots the cursor and the Dock's starting bounds.
2. Each drag frame computes only the new `x`/`y` and calls `setBounds(...)` with the **original width and height explicitly preserved**. It does not use repeated `setPosition(...)` calls.
3. On persistence, the Dock width/height are normalized again from `getDockSize(workArea, dockVisualMode)` before snap and placement ratios are stored.
4. On Windows, the frameless Dock disables `thickFrame` and rejects manual resize attempts because Dock size changes are application-controlled only.

This design intentionally makes size stability independent from movement and prevents an accidental movement-time size drift from becoming persisted state.

### Human acceptance status

The previous packaged 1.2.2 artifact still failed Human runtime testing: the expanded Panel progressively enlarged while dragging. The source changes above are a **new fix candidate**, not an accepted fix.

The public Issue #1 remains open until a newly packaged Windows artifact proves all of the following:

- Panel dragging moves without any growth/shrink drift;
- Panel remains at its intended logical size after release;
- snap and placement persistence still work;
- toolbar controls remain clickable;
- Dial click-to-expand and Dial drag-to-move remain intact.

## Alarm calculation

`electron/services/alarm-occurrence.js` owns the canonical next-occurrence logic, including the existing five-minute grace period. Both the scheduler and compact Dock query this same logic; the Dock obtains it through the `alarms-get-next` IPC endpoint.

## Store

Schema 4 uses explicit migrations and future-schema read-only protection. Writes use a temporary file followed by atomic rename. Failed replacement does not copy over the live store and does not mutate the in-memory cache.

## Compact Dock updates

`store-changed` carries the changed key. The compact Dock refreshes only the affected slice; alarm-trigger events refresh the canonical next-alarm value.

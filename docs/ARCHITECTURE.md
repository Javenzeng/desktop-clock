# WhenDeck architecture

## 1.6 desktop lifecycle

The main process owns the visible surface, placement and one idle timeout. Closing the main window returns to a snapped dial. A free dial stays put until dragged or explicitly returned to an edge. A temporary panel falls back to dial after 10 seconds away, then an attached dial becomes an 8 × 44 DIP handle after 30 seconds. Hover, drag, menu and press protect the surface. The handle is derived from the full dial, never saved as placement. Explicit hide cancels pending transitions until a tray action or requested reminder. Pin and automatic edge hiding are independent settings. Timers for reminders remain independent of renderer visibility.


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

Click expands the dial, explicit collapse returns to it, and a drag starts only after pointer movement. The native process owns window placement and canonical size; a plain click must never write native bounds. The selected city and dial size are settings. A new profile uses local time. Alarm times always refer to the system time zone. Both views read and control the same persistent countdown and scheduler.

## Alarm calculation

`electron/services/alarm-occurrence.js` owns canonical next-occurrence logic, including the existing five-minute grace period. Both the scheduler and compact Dock query the same logic; the Dock obtains it through the `alarms-get-next` IPC endpoint.

## Store

Schema 5 uses explicit migrations and future-schema read-only protection. Writes use a temporary file followed by atomic rename. Failed replacement does not copy over the live store and does not mutate the in-memory cache.

## Compact Dock updates

`store-changed` carries the changed key. The compact Dock refreshes only the affected slice; alarm-trigger events refresh the canonical next-alarm value.

The stored dial size (small, standard, large) controls the circular Dock window. Electron keeps its existing display-relative anchor when sizing it. The renderer reports the expanded panel’s content height. Native layout bounds it to the display work area, and the city list scrolls when needed. Selecting a dial size in Settings previews the actual footprint at the Dock position while Settings retains focus.

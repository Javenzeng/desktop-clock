# Changelog

## 1.2.2 — Development candidate (not yet accepted)

- Centralized notification-to-window routing in the Electron main process.
- Removed BrowserWindow ownership from alarm/countdown schedulers.
- Added explicit schema 4 migrations and future-schema read-only protection.
- Removed unused `launchAtLogin` / `defaultAlarmSound` schema fields.
- Removed non-atomic copy-over-live fallback after store rename failure.
- Unified next-alarm calculation for scheduler and Dock UI.
- Reduced unnecessary alarm rescheduling and Dock store reloads.
- Removed stale single-window compact CSS and empty App.css dependency.
- Simplified source-integrity verification to durable file-level invariants.
- Consolidated store regression tests and added lifecycle hardening tests.
- The first Panel drag fix replaced renderer movement with a native Electron drag region, but Human Windows testing showed progressive window enlargement and rejected that approach.
- Current fix candidate removes the Panel native drag region, routes Panel and Dial movement through the controlled drag IPC, preserves starting width/height on every movement `setBounds(...)`, normalizes canonical Dock size before persistence, disables the Windows Dock `thickFrame`, and rejects manual resize attempts.

### Human acceptance remains open

The previously packaged 1.2.2 artifact is rejected for the Dock drag blocker. The current source change is **pending a new package and Human runtime/UX retest**. There is no stable v1.2.2 release yet.

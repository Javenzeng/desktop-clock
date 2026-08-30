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
- Replaced the expanded Dock Panel's renderer pointer-move drag loop with a native Electron drag-region attempt while preserving Dial click-vs-drag arbitration.

### Known blocking regression

Human runtime testing of the packaged 1.2.2 candidate shows the expanded Dock Panel can still progressively resize/enlarge while dragging. The native drag attempt is therefore **not accepted as a completed fix**. There is no stable v1.2.2 release yet.

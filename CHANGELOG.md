# Changelog

## 1.2.2 — 2026-08-30

First stable public OSS baseline.

### Reliability and lifecycle hardening

- Centralized notification-to-window routing in the Electron main process.
- Removed BrowserWindow ownership from alarm/countdown schedulers.
- Added explicit schema 4 migrations and future-schema read-only protection.
- Removed unused `launchAtLogin` / `defaultAlarmSound` schema fields.
- Removed the non-atomic copy-over-live fallback after store rename failure.
- Unified next-alarm calculation for scheduler and Dock UI.
- Reduced unnecessary alarm rescheduling and Dock store reloads.
- Removed stale single-window compact CSS and the empty App.css dependency.
- Simplified source-integrity verification to durable file-level invariants.
- Consolidated store regression tests and added lifecycle hardening tests.

### Dock movement fix

- Rejected an earlier native drag-region attempt after Windows runtime testing reproduced progressive Panel enlargement.
- Routed Panel and Dial movement through the controlled Dock drag IPC.
- Reasserted drag-start width/height on every movement bounds update.
- Normalized canonical Dock size before snap/persistence.
- Disabled the Windows Dock `thickFrame` and rejected manual resize attempts.

### Acceptance

Electron 1.2.2 was explicitly accepted after Windows Human runtime/UX testing on 2026-08-30. The accepted portable executable SHA-256 is:

`6785CED7C9CC6130E86B689AD5201406047495509746538B55425B933B3B039C`

# Changelog

## 1.6.0 — Desktop interactions

- Close to the dial, double-click to reopen the main window, or hide explicitly from the context menu.
- Pin a panel to keep it open. Otherwise it folds after 10 seconds away. An attached dial retreats after 30 seconds.
- Simplified navigation and stopped hidden clock views from refreshing.

## 1.5.2 — Windows startup

- Added the option to start WhenDeck on Windows sign-in.

## 1.5.1 — Floating clock and desktop layout

- Preview a dial size at its desktop location from Settings. The dial uses a single clock face.
- The panel fits its contents, pairs city and date with the time, and lets you scroll through every city.
- More compact settings, clock and alarm rows; fewer decorative rings and duplicate actions.

## 1.5.0 — Desktop interaction update

- Move and collapse the floating clock in place, change the dial size and choose its city independently of list order.
- Read daily alarms in local time, including their next occurrence. Undo accidental alarm and city deletions.
- Set custom countdown durations and pause or resume from either window.
- Improved keyboard navigation, Chinese and English accessible names, and explicit preference choices.

## 1.4.0 — 2026-09-01

Resident-quality and cleanup release.

### Lower idle cost

- Removed the continuously animated Dock glow and its `dial-breathe` animation after real-machine A/B evidence identified it as the dominant idle-CPU cost in the Dock state.
- Removed continuous `ambient-drift` motion while keeping the static ambient visual treatment.
- Kept the existing Electron runtime and scheduler architecture; no timer framework or optimization layer was added.

### Simpler motion behavior

- Removed the application-specific **Reduce Motion** setting, state, persistence field, type wiring, translations and custom CSS class.
- Kept system accessibility behavior through `prefers-reduced-motion` in the renderer/CSS and Electron system animation preferences in the main process.
- Kept schema 4 with no migration or compatibility branch; stale persisted `reduceMotion` data is naturally normalized away.

### Theme and copy cleanup

- Fixed Alarm time fields in light theme by replacing dark-only hard-coded colors with existing theme tokens.
- Replaced the world-clock note example with persona-neutral copy.

### Verification and acceptance

- Final candidate: 16 changed paths, 14 insertions / 84 deletions, net **-70 lines** from v1.3.0.
- Automated verification passed: 22 test files / 91 tests, check and build.
- Portable and NSIS installer packaging passed under fresh external scratch execution.
- Human Windows cover-install acceptance passed: prior settings/data remained, alarms and countdowns remained normal, Reduce Motion was gone, Alarm light-theme colors were correct, and relaunch was normal.

Accepted v1.4.0 artifacts:

```text
3534A5623E402A52D9ECB3A4D0304ED72B6B0E8CE76DEA6D632B52CA58016D35  WhenDeck-1.4.0.exe
6916012E8A7D4BD33DE384BE6120658270BE4B6083E81D54A97AE7D085D5D2FC  WhenDeck-Setup-1.4.0.exe
```

## 1.3.0 — 2026-08-31

Product identity and visual coherence release.

### WhenDeck identity

- Renamed the public product identity from Desktop Clock to **WhenDeck**.
- Adopted the release line **WhenDeck — Now. Next. Remaining.**
- Added the WhenDeck layered-deck brand mark across runtime and packaging surfaces.
- Updated main-window, Dock, tray and packaged artifact identity.
- Added both portable and NSIS installer artifacts.

### Privacy and project contact

- Removed the personal developer email from the product UI/runtime.
- Removed `mailto:` / copy-email / personal-contact IPC capability.
- Replaced personal contact actions with fixed project-level links:
  - Project Home
  - Feedback & Issues
- Renderer code cannot pass arbitrary external URLs through these actions.

### Settings and visual coherence

- Centered the Settings content within a bounded workspace.
- Refined the About surface around the WhenDeck identity, version, MIT license and project links.
- Kept the existing application architecture and avoided a global visual redesign.

### Compatibility and acceptance

- Preserved the existing local-data identity and schema so v1.2.2 user state carries forward.
- Preserved the Electron runtime and existing functional behavior.
- Automated verification passed with 22 test files / 91 tests before and after icon generation.
- Human Windows acceptance passed for both portable and installed runtime.
- Existing data remained available after upgrade.
- Alarms and countdowns continued to deliver Windows notifications.

Accepted v1.3.0 artifacts:

```text
756A59F938323BA890C7B9A39972AB095ABE63A8A4E8210028DC1A9D808FCB06  WhenDeck-1.3.0.exe
143971E50EC9C543430B8497A85049BD647E056274B18AA4EECEFF8D3E326900  WhenDeck-Setup-1.3.0.exe
```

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

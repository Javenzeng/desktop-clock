# Desktop Clock

A privacy-first Windows desktop clock and floating dock utility.

> **Development status** — The repository currently tracks the Electron 1.2.2 development candidate. There is **no stable public v1.2.2 release yet**. Human acceptance is blocked by a Windows Dock Panel drag bug that can progressively resize the window while dragging; the issue is tracked publicly and the fix will be developed in the open.

## What it includes

- world clocks;
- alarms;
- countdown timer;
- floating two-stage Dock (dial + expanded panel);
- system tray controls;
- light/dark/system themes;
- local settings/state persistence;
- multi-monitor Dock placement.

## Privacy

Desktop Clock is designed to work without an account or cloud dependency. No telemetry is enabled by default.

## Current engineering focus

The immediate goal is to close the Electron 1.2.2 functional baseline with real Windows runtime testing. After the stable Electron baseline is accepted and released, the project plans an evidence-driven Tauri 2 feasibility/benchmark phase rather than an automatic rewrite.

## Build locally

Requirements: Node.js/npm on Windows.

```bash
npm ci
npm test
npm run check
npm run build
```

Portable Electron packaging:

```bash
npm run electron:build
```

The generated executable is intentionally **not** published as a stable release until Human acceptance is complete.

## Repository status vs release status

Public source commits/issues are development history. A green build or packaging pass does not mean the release is accepted. Stable release status is represented by an explicit version tag/GitHub Release only after the Human runtime acceptance gate passes.

## Roadmap

1. Close the Electron 1.2.2 Dock drag blocker and complete Human acceptance.
2. Publish the licensed Stable v1.2.2 OSS baseline and Windows download.
3. Benchmark Electron vs a focused Tauri 2 spike (package size, idle RAM, process count, cold start and Dock interaction latency).
4. Decide whether migration is justified by evidence.

## License

A permissive OSS license will be selected before the first Stable OSS release. Until a LICENSE is added, the source is public for development transparency but no reuse license is granted by this repository.

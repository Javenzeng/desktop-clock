# WhenDeck

**WhenDeck — Now. Next. Remaining.**

A quiet, privacy-first Windows time control surface for world clocks, alarms, countdowns, and a floating clock that tucks into the screen edge.

**Source on main · v1.6.0** | [Latest packaged release · v1.4.0](https://github.com/Javenzeng/desktop-clock/releases/tag/v1.4.0)

WhenDeck is designed to stay quietly useful on the desktop all day: no account, no cloud dependency, and no telemetry by default.

> The repository keeps the historical `desktop-clock` slug for continuity. The product name is **WhenDeck**.

## Highlights

- World clocks
- Alarms with Windows notifications
- Countdown timer with Windows notifications
- Floating dial, pinnable panel and automatic edge hiding
- System tray controls
- Light / dark / system themes
- Local settings and state persistence
- Multi-monitor Dock placement
- Portable Windows executable
- Windows installer

## Download

Choose a download from the [v1.4.0 release](https://github.com/Javenzeng/desktop-clock/releases/tag/v1.4.0):

- `WhenDeck-1.4.0.exe` — run directly to try WhenDeck without installing it
- `WhenDeck-Setup-1.4.0.exe` — install WhenDeck on this PC or upgrade an existing installation

The v1.4.0 executables are currently **unsigned**. Windows may display a SmartScreen warning.

Verify the files before running them:

```text
3534A5623E402A52D9ECB3A4D0304ED72B6B0E8CE76DEA6D632B52CA58016D35  WhenDeck-1.4.0.exe
6916012E8A7D4BD33DE384BE6120658270BE4B6083E81D54A97AE7D085D5D2FC  WhenDeck-Setup-1.4.0.exe
```

The same checksums are published with the release as `SHA256SUMS.txt`.

## First use

Close the main window to return to the dial. Double-click the dial for the main window. An unpinned panel folds after 10 seconds away. A docked dial retreats after 30 seconds away. Hover or click the handle to reveal it. Right-click to hide until recalled from the tray. Click the dial to expand it, or drag to reposition it. Right-click the dial or open the panel menu to change its size. Collapse the panel to return to the dial. The Windows tray icon opens the main window.

## Upgrade continuity

v1.4.0 preserves the existing local-data identity and schema used by v1.3.0. Human Windows acceptance verified a direct cover-install over v1.3.0: existing settings/data remained available, alarms and countdowns remained normal, and the installed app relaunched normally.

## Resident quality

v1.4.0 removes an unnecessary continuously animated Dock glow and the now-obsolete application-specific Reduce Motion setting. System reduced-motion preferences remain respected through the platform. Human real-machine acceptance observed approximately 0.1% CPU at the captured idle moment after the cleanup; Task Manager memory observations are treated as smoke evidence rather than a controlled benchmark.

## Privacy

WhenDeck works without an account or cloud service. Application state is stored locally. No telemetry is enabled by default.

The About surface links only to the project home and GitHub issue tracker; it does not expose a personal developer email.

## Build from source

Requirements:

- Windows
- Node.js and npm

Install the exact dependency tree and run the checks:

```bash
npm ci
npm test
npm run check
npm run build
```

Build the portable executable:

```bash
npm run electron:build
```

Build the installer:

```bash
npm run electron:build:installer
```

See [`docs/RELEASING.md`](docs/RELEASING.md) for release-build and verification guidance.

## Architecture

The accepted runtime remains Electron with a React/Vite renderer. Window lifecycle is centralized in the Electron main process, and alarm/countdown services do not own BrowserWindow instances. The Dock has explicit movement/size invariants to avoid Windows DPI-related bounds drift.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Roadmap

The Tauri feasibility spike is complete and the project decision is **KEEP_ELECTRON**. v1.4.0 is the accepted resident-quality baseline.

See [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Contributing

Bug reports and focused pull requests are welcome. Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a PR. Security-sensitive reports should follow [`SECURITY.md`](SECURITY.md).

## License

MIT License. See [`LICENSE`](LICENSE).

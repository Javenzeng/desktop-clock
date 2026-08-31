# WhenDeck

**WhenDeck — Now. Next. Remaining.**

A quiet, privacy-first Windows time control surface for world clocks, alarms, countdowns, and a floating two-stage Dock.

**Current stable release: v1.3.0**

WhenDeck is designed to stay quietly useful on the desktop all day: no account, no cloud dependency, and no telemetry by default.

> The repository keeps the historical `desktop-clock` slug for continuity. The product name is **WhenDeck**.

## Highlights

- World clocks
- Alarms with Windows notifications
- Countdown timer with Windows notifications
- Floating two-stage Dock: compact dial + expanded panel
- System tray controls
- Light / dark / system themes
- Local settings and state persistence
- Multi-monitor Dock placement
- Portable Windows executable
- Windows installer

## Download

Download either artifact from the GitHub **Releases** page:

- `WhenDeck-1.3.0.exe` — portable Windows executable
- `WhenDeck-Setup-1.3.0.exe` — Windows installer

The v1.3.0 executables are currently **unsigned**. Windows may display a SmartScreen warning.

Verify the files before running them:

```text
756A59F938323BA890C7B9A39972AB095ABE63A8A4E8210028DC1A9D808FCB06  WhenDeck-1.3.0.exe
143971E50EC9C543430B8497A85049BD647E056274B18AA4EECEFF8D3E326900  WhenDeck-Setup-1.3.0.exe
```

The same checksums are published with the release as `SHA256SUMS.txt`.

## Upgrade continuity

v1.3.0 changes the public product identity to WhenDeck while preserving the existing local-data identity used by v1.2.2. Human Windows acceptance verified that existing alarms, world clocks, settings and other local state remained available after the upgrade.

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

The Tauri feasibility spike is complete and the project decision is **KEEP_ELECTRON**. v1.3.0 is the accepted WhenDeck product-identity baseline.

See [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Contributing

Bug reports and focused pull requests are welcome. Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a PR. Security-sensitive reports should follow [`SECURITY.md`](SECURITY.md).

## License

MIT License. See [`LICENSE`](LICENSE).

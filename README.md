# Desktop Clock

A polished, privacy-first Windows desktop clock and floating dock utility.

**Current stable release: v1.2.2**

Desktop Clock is designed to stay quietly useful on the desktop all day: no account, no cloud dependency, and no telemetry by default.

## Highlights

- World clocks
- Alarms
- Countdown timer
- Floating two-stage Dock: compact dial + expanded panel
- System tray controls
- Light / dark / system themes
- Local settings and state persistence
- Multi-monitor Dock placement
- Portable Windows executable

## Download

Download `DesktopClock-1.2.2.exe` from the GitHub **Releases** page.

The v1.2.2 portable executable is currently **unsigned**. Windows may display a SmartScreen warning. Verify the file before running it:

```text
SHA-256
6785CED7C9CC6130E86B689AD5201406047495509746538B55425B933B3B039C  DesktopClock-1.2.2.exe
```

The same checksum is published with the release as `SHA256SUMS.txt`.

## Privacy

Desktop Clock works without an account or cloud service. Application state is stored locally. No telemetry is enabled by default.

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

Build the portable Electron executable:

```bash
npm run electron:build
```

See [`docs/RELEASING.md`](docs/RELEASING.md) for the release-build procedure and verification steps.

## Architecture

The current stable baseline uses Electron with a React/Vite renderer. Window lifecycle is centralized in the Electron main process; alarm/countdown services do not own BrowserWindow instances. The Dock has explicit movement/size invariants to avoid Windows DPI-related bounds drift.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Roadmap

v1.2.2 is the accepted Electron functional baseline. The next engineering phase is a focused Tauri 2 feasibility and benchmark spike—not an automatic rewrite. Migration will be decided from measured package size, idle RAM, process count, startup time and Dock interaction behavior.

See [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Contributing

Bug reports and focused pull requests are welcome. Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a PR. Security-sensitive reports should follow [`SECURITY.md`](SECURITY.md).

## License

MIT License. See [`LICENSE`](LICENSE).

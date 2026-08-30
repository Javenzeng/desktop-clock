# Release build procedure

Desktop Clock uses a deterministic dependency install and a repeatable Windows packaging procedure. This document does **not** claim byte-for-byte reproducible Electron binaries across arbitrary machines or timestamps.

## Prerequisites

- Windows
- Node.js/npm compatible with the lockfile
- A clean source checkout
- No previously built Desktop Clock executable running from the checkout's generated output directories

## Build

From the repository root:

```powershell
npm ci
npm run electron:build
```

`npm ci` is required for release builds; do not treat an existing `node_modules` directory as authoritative.

The Electron build runs project tests/checks before producing the portable Windows executable.

## Verify

For v1.2.2:

```powershell
Get-FileHash .\dist-electron\DesktopClock-1.2.2.exe -Algorithm SHA256
```

The Human-accepted v1.2.2 release artifact has:

```text
6785CED7C9CC6130E86B689AD5201406047495509746538B55425B933B3B039C  DesktopClock-1.2.2.exe
```

If a locally rebuilt executable has a different hash, do not represent it as the exact Human-accepted artifact. Treat it as a new build requiring its own provenance and, when behavior or release identity matters, appropriate validation.

## Windows file locks

Desktop Clock is a tray application. Closing the visible window may only hide it. Fully quit the previous build before packaging; otherwise Windows may keep generated Electron output locked.

Do not bypass project cleanup or manually mutate generated output to work around a lock. Exit the lock holder and rerun from `npm ci`.

## Signing

The v1.2.2 portable artifact is unsigned. Code signing is a distribution-quality improvement for a future release and is not retroactively asserted for v1.2.2.

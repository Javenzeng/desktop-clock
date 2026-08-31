# Release build procedure

WhenDeck uses a deterministic dependency install and a controlled Windows packaging procedure. This document does **not** claim byte-for-byte reproducible Electron binaries across arbitrary machines or timestamps.

## Prerequisites

- Windows
- Node.js/npm compatible with the lockfile
- A clean source checkout
- No previously built WhenDeck executable running from generated output directories

If the canonical working copy lives inside Google Drive, OneDrive or another cloud-synced directory, perform dependency installation and packaging in a non-synced scratch copy. Do not create `node_modules` or high-churn build trees inside the synchronized canonical workspace.

## Build

From a clean non-synced release workspace:

```powershell
npm ci
npm run electron:build
npm run electron:build:installer
```

`npm ci` is required for release builds; do not treat an existing `node_modules` directory as authoritative.

Both packaging commands run project tests/checks before producing their Windows artifacts.

## Verify

For the Human-accepted v1.3.0 artifacts:

```text
756A59F938323BA890C7B9A39972AB095ABE63A8A4E8210028DC1A9D808FCB06  WhenDeck-1.3.0.exe
143971E50EC9C543430B8497A85049BD647E056274B18AA4EECEFF8D3E326900  WhenDeck-Setup-1.3.0.exe
```

A locally rebuilt executable may have a different hash because Electron packaging is not claimed to be byte-for-byte reproducible across arbitrary environments. Do not represent a different build as the exact Human-accepted artifact; give it its own provenance and validation.

## Windows file locks

WhenDeck is a tray application. Closing the visible window may only hide it. Fully quit a previous build before packaging; otherwise Windows may keep generated Electron output locked.

Do not bypass project cleanup or manually mutate generated output to work around a lock. Exit the lock holder and rerun from the clean dependency reconstruction step.

## Signing

The accepted v1.3.0 artifacts are unsigned. Windows may display a SmartScreen/reputation warning. Code signing remains a future distribution-quality gate and is not retroactively asserted for this release.

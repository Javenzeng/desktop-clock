# Contributing

Thanks for helping improve WhenDeck.

## Before opening a change

- Search existing issues first.
- Keep changes focused and explain the user-visible or engineering reason.
- For substantial behavior or architecture changes, open an issue before investing in a large implementation.
- Do not mix unrelated refactors into a bug fix.

## Local checks

From the repository root:

```bash
npm ci
npm test
npm run check
npm run build
```

Windows packaging can be checked with:

```bash
npm run electron:build
npm run electron:build:installer
```

## Pull requests

A good PR should include:

- a concise problem statement;
- the scope of the change;
- relevant tests or regression coverage;
- Windows/runtime observations when the change affects window behavior, tray behavior, notifications, persistence or packaging;
- screenshots only when they materially clarify a UI change.

Do not claim that a build is a stable release merely because automated checks pass. Release acceptance and publication are maintainer decisions.

## Privacy and scope

WhenDeck is privacy-first. Avoid adding telemetry, accounts, cloud dependencies or network requirements without prior project-level discussion.

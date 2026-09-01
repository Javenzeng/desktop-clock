# Roadmap

## Stable baseline — WhenDeck v1.4.0

WhenDeck v1.4.0 is the accepted Electron resident-quality baseline.

It includes the Windows main time surface, world clocks, alarms, countdowns, system tray behavior, local persistence, themes, the two-stage floating Dock, Windows notifications, portable distribution and an installer.

v1.4.0 also removes unnecessary continuous Dock/ambient animation and the obsolete application-specific Reduce Motion mechanism while retaining system reduced-motion accessibility behavior. The release intentionally reduces code and resident cost without adding a performance framework or changing the scheduler architecture.

## Runtime decision — KEEP_ELECTRON

A Tauri 2 feasibility spike was completed against the accepted Electron baseline.

The spike demonstrated substantial package-size and startup advantages, but the reviewed non-parity candidate used materially more idle RAM/processes and retained meaningful lifecycle, parity and hardening migration cost.

The project decision is therefore:

**KEEP_ELECTRON**

The Tauri spike remains historical decision evidence and is not an active migration line.

## Candidate future quality gates

Future work should be authorized as focused gates rather than bundled into unrelated releases. Candidate areas include:

- dependency/security hardening;
- Windows code signing and reputation/distribution quality;
- accessibility and native-feeling polish;
- packaging/release automation improvements;
- focused product improvements grounded in real user needs.

No item in this list is automatically authorized by the roadmap.

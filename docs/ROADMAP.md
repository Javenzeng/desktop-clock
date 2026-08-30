# Roadmap

## Stable baseline — v1.2.2

Electron 1.2.2 is the accepted functional reference for Desktop Clock.

The stable baseline includes the Windows main clock, alarms, countdown, world clocks, system tray behavior, local persistence, themes, and the two-stage floating Dock.

## Next: Tauri 2 feasibility and benchmark

The next engineering step is a focused spike, not a migration commitment.

The spike should validate:

- main window behavior;
- transparent frameless Dock;
- native/controlled drag feasibility;
- system tray;
- notifications;
- always-on-top behavior;
- multi-monitor placement;
- startup behavior;
- suspend/resume handling;
- persistence approach.

Compare the accepted Electron baseline against the spike using:

- packaged size;
- idle RAM;
- process count;
- cold startup time;
- Dock interaction latency.

Migration should proceed only if the evidence materially advances the product goal: a polished, lightweight, privacy-first Windows desktop utility.

## Later work

If Tauri is selected, functional parity comes before redesign or feature expansion. Native polish, accessibility, packaging/signing quality and distribution improvements follow only after parity is accepted.
